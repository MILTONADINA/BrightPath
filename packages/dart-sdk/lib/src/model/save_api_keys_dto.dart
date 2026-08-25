//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_key_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_api_keys_dto.g.dart';

/// SaveApiKeysDto
///
/// Properties:
/// * [keys] - List of API keys to save
@BuiltValue()
abstract class SaveApiKeysDto
    implements Built<SaveApiKeysDto, SaveApiKeysDtoBuilder> {
  /// List of API keys to save
  @BuiltValueField(wireName: r'keys')
  BuiltList<ApiKeyItemDto> get keys;

  SaveApiKeysDto._();

  factory SaveApiKeysDto([void updates(SaveApiKeysDtoBuilder b)]) =
      _$SaveApiKeysDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveApiKeysDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveApiKeysDto> get serializer =>
      _$SaveApiKeysDtoSerializer();
}

class _$SaveApiKeysDtoSerializer
    implements PrimitiveSerializer<SaveApiKeysDto> {
  @override
  final Iterable<Type> types = const [SaveApiKeysDto, _$SaveApiKeysDto];

  @override
  final String wireName = r'SaveApiKeysDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveApiKeysDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'keys';
    yield serializers.serialize(
      object.keys,
      specifiedType: const FullType(BuiltList, [FullType(ApiKeyItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveApiKeysDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SaveApiKeysDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'keys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiKeyItemDto),
                    ]),
                  )
                  as BuiltList<ApiKeyItemDto>;
          result.keys.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveApiKeysDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveApiKeysDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
