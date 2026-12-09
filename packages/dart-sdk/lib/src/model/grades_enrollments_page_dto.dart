//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/capped_list_meta_dto.dart';
import 'package:brightpath_api/src/model/grades_enrollment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_enrollments_page_dto.g.dart';

/// GradesEnrollmentsPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class GradesEnrollmentsPageDto
    implements
        Built<GradesEnrollmentsPageDto, GradesEnrollmentsPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GradesEnrollmentRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CappedListMetaDto get meta;

  GradesEnrollmentsPageDto._();

  factory GradesEnrollmentsPageDto([
    void updates(GradesEnrollmentsPageDtoBuilder b),
  ]) = _$GradesEnrollmentsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesEnrollmentsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesEnrollmentsPageDto> get serializer =>
      _$GradesEnrollmentsPageDtoSerializer();
}

class _$GradesEnrollmentsPageDtoSerializer
    implements PrimitiveSerializer<GradesEnrollmentsPageDto> {
  @override
  final Iterable<Type> types = const [
    GradesEnrollmentsPageDto,
    _$GradesEnrollmentsPageDto,
  ];

  @override
  final String wireName = r'GradesEnrollmentsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesEnrollmentsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(GradesEnrollmentRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CappedListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesEnrollmentsPageDto object, {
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
    required GradesEnrollmentsPageDtoBuilder result,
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
                      FullType(GradesEnrollmentRowDto),
                    ]),
                  )
                  as BuiltList<GradesEnrollmentRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CappedListMetaDto),
                  )
                  as CappedListMetaDto;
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
  GradesEnrollmentsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesEnrollmentsPageDtoBuilder();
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
