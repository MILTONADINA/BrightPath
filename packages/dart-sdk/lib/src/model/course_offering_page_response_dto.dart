//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_offering_list_item_dto.dart';
import 'package:brightpath_api/src/model/course_offering_summary_dto.dart';
import 'package:brightpath_api/src/model/course_offering_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_offering_page_response_dto.g.dart';

/// CourseOfferingPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [summary]
@BuiltValue()
abstract class CourseOfferingPageResponseDto
    implements
        Built<
          CourseOfferingPageResponseDto,
          CourseOfferingPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<CourseOfferingListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  CourseOfferingPageMetaDto get meta;

  @BuiltValueField(wireName: r'summary')
  CourseOfferingSummaryDto get summary;

  CourseOfferingPageResponseDto._();

  factory CourseOfferingPageResponseDto([
    void updates(CourseOfferingPageResponseDtoBuilder b),
  ]) = _$CourseOfferingPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseOfferingPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseOfferingPageResponseDto> get serializer =>
      _$CourseOfferingPageResponseDtoSerializer();
}

class _$CourseOfferingPageResponseDtoSerializer
    implements PrimitiveSerializer<CourseOfferingPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    CourseOfferingPageResponseDto,
    _$CourseOfferingPageResponseDto,
  ];

  @override
  final String wireName = r'CourseOfferingPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseOfferingPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(CourseOfferingListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CourseOfferingPageMetaDto),
    );
    yield r'summary';
    yield serializers.serialize(
      object.summary,
      specifiedType: const FullType(CourseOfferingSummaryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseOfferingPageResponseDto object, {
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
    required CourseOfferingPageResponseDtoBuilder result,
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
                      FullType(CourseOfferingListItemDto),
                    ]),
                  )
                  as BuiltList<CourseOfferingListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CourseOfferingPageMetaDto),
                  )
                  as CourseOfferingPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CourseOfferingSummaryDto),
                  )
                  as CourseOfferingSummaryDto;
          result.summary.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseOfferingPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseOfferingPageResponseDtoBuilder();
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
