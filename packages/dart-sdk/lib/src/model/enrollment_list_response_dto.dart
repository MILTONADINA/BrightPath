//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrollment_list_meta_dto.dart';
import 'package:brightpath_api/src/model/enrollment_list_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_list_response_dto.g.dart';

/// EnrollmentListResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EnrollmentListResponseDto
    implements
        Built<EnrollmentListResponseDto, EnrollmentListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<EnrollmentListItemResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  EnrollmentListMetaDto get meta;

  EnrollmentListResponseDto._();

  factory EnrollmentListResponseDto([
    void updates(EnrollmentListResponseDtoBuilder b),
  ]) = _$EnrollmentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentListResponseDto> get serializer =>
      _$EnrollmentListResponseDtoSerializer();
}

class _$EnrollmentListResponseDtoSerializer
    implements PrimitiveSerializer<EnrollmentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentListResponseDto,
    _$EnrollmentListResponseDto,
  ];

  @override
  final String wireName = r'EnrollmentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(EnrollmentListItemResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EnrollmentListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentListResponseDto object, {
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
    required EnrollmentListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EnrollmentListItemResponseDto),
                    ]),
                  )
                  as BuiltList<EnrollmentListItemResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EnrollmentListMetaDto),
                  )
                  as EnrollmentListMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentListResponseDtoBuilder();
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
