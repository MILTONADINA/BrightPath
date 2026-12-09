//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_keys_key_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_key_version_page_dto.g.dart';

/// SecurityKeysKeyVersionPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class SecurityKeysKeyVersionPageDto
    implements
        Built<
          SecurityKeysKeyVersionPageDto,
          SecurityKeysKeyVersionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<SecurityKeysKeyVersionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SecurityKeysKeyVersionPageDto._();

  factory SecurityKeysKeyVersionPageDto([
    void updates(SecurityKeysKeyVersionPageDtoBuilder b),
  ]) = _$SecurityKeysKeyVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysKeyVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysKeyVersionPageDto> get serializer =>
      _$SecurityKeysKeyVersionPageDtoSerializer();
}

class _$SecurityKeysKeyVersionPageDtoSerializer
    implements PrimitiveSerializer<SecurityKeysKeyVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysKeyVersionPageDto,
    _$SecurityKeysKeyVersionPageDto,
  ];

  @override
  final String wireName = r'SecurityKeysKeyVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysKeyVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityKeysKeyVersionDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysKeyVersionPageDto object, {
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
    required SecurityKeysKeyVersionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityKeysKeyVersionDto),
                    ]),
                  )
                  as BuiltList<SecurityKeysKeyVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysKeyVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysKeyVersionPageDtoBuilder();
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
