//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_offering_summary_dto.g.dart';

/// CourseOfferingSummaryDto
///
/// Properties:
/// * [totalOfferings]
/// * [totalCredits]
/// * [totalEnrolled]
/// * [totalCapacity]
@BuiltValue()
abstract class CourseOfferingSummaryDto
    implements
        Built<CourseOfferingSummaryDto, CourseOfferingSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'totalOfferings')
  num get totalOfferings;

  @BuiltValueField(wireName: r'totalCredits')
  num get totalCredits;

  @BuiltValueField(wireName: r'totalEnrolled')
  num get totalEnrolled;

  @BuiltValueField(wireName: r'totalCapacity')
  num get totalCapacity;

  CourseOfferingSummaryDto._();

  factory CourseOfferingSummaryDto(
          [void updates(CourseOfferingSummaryDtoBuilder b)]) =
      _$CourseOfferingSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseOfferingSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseOfferingSummaryDto> get serializer =>
      _$CourseOfferingSummaryDtoSerializer();
}

class _$CourseOfferingSummaryDtoSerializer
    implements PrimitiveSerializer<CourseOfferingSummaryDto> {
  @override
  final Iterable<Type> types = const [
    CourseOfferingSummaryDto,
    _$CourseOfferingSummaryDto
  ];

  @override
  final String wireName = r'CourseOfferingSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseOfferingSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalOfferings';
    yield serializers.serialize(
      object.totalOfferings,
      specifiedType: const FullType(num),
    );
    yield r'totalCredits';
    yield serializers.serialize(
      object.totalCredits,
      specifiedType: const FullType(num),
    );
    yield r'totalEnrolled';
    yield serializers.serialize(
      object.totalEnrolled,
      specifiedType: const FullType(num),
    );
    yield r'totalCapacity';
    yield serializers.serialize(
      object.totalCapacity,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseOfferingSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CourseOfferingSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalOfferings':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalOfferings = valueDes;
          break;
        case r'totalCredits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalCredits = valueDes;
          break;
        case r'totalEnrolled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalEnrolled = valueDes;
          break;
        case r'totalCapacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseOfferingSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseOfferingSummaryDtoBuilder();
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
