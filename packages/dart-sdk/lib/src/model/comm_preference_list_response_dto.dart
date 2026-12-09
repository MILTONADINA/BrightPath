//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_preference_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_preference_list_response_dto.g.dart';

/// CommPreferenceListResponseDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class CommPreferenceListResponseDto
    implements
        Built<
          CommPreferenceListResponseDto,
          CommPreferenceListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<CommPreferenceResponseDto> get items;

  CommPreferenceListResponseDto._();

  factory CommPreferenceListResponseDto([
    void updates(CommPreferenceListResponseDtoBuilder b),
  ]) = _$CommPreferenceListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommPreferenceListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommPreferenceListResponseDto> get serializer =>
      _$CommPreferenceListResponseDtoSerializer();
}

class _$CommPreferenceListResponseDtoSerializer
    implements PrimitiveSerializer<CommPreferenceListResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommPreferenceListResponseDto,
    _$CommPreferenceListResponseDto,
  ];

  @override
  final String wireName = r'CommPreferenceListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommPreferenceListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(CommPreferenceResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommPreferenceListResponseDto object, {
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
    required CommPreferenceListResponseDtoBuilder result,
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
                      FullType(CommPreferenceResponseDto),
                    ]),
                  )
                  as BuiltList<CommPreferenceResponseDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommPreferenceListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommPreferenceListResponseDtoBuilder();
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
