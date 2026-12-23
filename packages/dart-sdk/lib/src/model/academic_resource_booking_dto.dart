//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_resource_booking_dto.g.dart';

/// AcademicResourceBookingDto
///
/// Properties:
/// * [reservationId]
/// * [timetableVersionId]
/// * [slotNo]
/// * [facilityId]
/// * [startsAt]
/// * [endsAt]
/// * [reasons]
@BuiltValue()
abstract class AcademicResourceBookingDto
    implements
        Built<AcademicResourceBookingDto, AcademicResourceBookingDtoBuilder> {
  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'timetable_version_id')
  String get timetableVersionId;

  @BuiltValueField(wireName: r'slot_no')
  int get slotNo;

  @BuiltValueField(wireName: r'facility_id')
  String get facilityId;

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<AcademicResourceBookingDtoReasonsEnum> get reasons;
  // enum reasonsEnum {  FACILITY_LINK_CHANGED,  CAPACITY_REDUCED,  KIND_CHANGED,  AVAILABILITY_NOT_DECLARED,  OUTSIDE_AVAILABILITY,  SAFETY_ASSERTION_EXPIRED,  SAFETY_ASSERTION_UNVERIFIED,  };

  AcademicResourceBookingDto._();

  factory AcademicResourceBookingDto(
          [void updates(AcademicResourceBookingDtoBuilder b)]) =
      _$AcademicResourceBookingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicResourceBookingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicResourceBookingDto> get serializer =>
      _$AcademicResourceBookingDtoSerializer();
}

class _$AcademicResourceBookingDtoSerializer
    implements PrimitiveSerializer<AcademicResourceBookingDto> {
  @override
  final Iterable<Type> types = const [
    AcademicResourceBookingDto,
    _$AcademicResourceBookingDto
  ];

  @override
  final String wireName = r'AcademicResourceBookingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicResourceBookingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'timetable_version_id';
    yield serializers.serialize(
      object.timetableVersionId,
      specifiedType: const FullType(String),
    );
    yield r'slot_no';
    yield serializers.serialize(
      object.slotNo,
      specifiedType: const FullType(int),
    );
    yield r'facility_id';
    yield serializers.serialize(
      object.facilityId,
      specifiedType: const FullType(String),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(
          BuiltList, [FullType(AcademicResourceBookingDtoReasonsEnum)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicResourceBookingDto object, {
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
    required AcademicResourceBookingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reservationId = valueDes;
          break;
        case r'timetable_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.timetableVersionId = valueDes;
          break;
        case r'slot_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.slotNo = valueDes;
          break;
        case r'facility_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facilityId = valueDes;
          break;
        case r'starts_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.endsAt = valueDes;
          break;
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicResourceBookingDtoReasonsEnum)]),
          ) as BuiltList<AcademicResourceBookingDtoReasonsEnum>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicResourceBookingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicResourceBookingDtoBuilder();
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

class AcademicResourceBookingDtoReasonsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FACILITY_LINK_CHANGED')
  static const AcademicResourceBookingDtoReasonsEnum FACILITY_LINK_CHANGED =
      _$academicResourceBookingDtoReasonsEnum_FACILITY_LINK_CHANGED;
  @BuiltValueEnumConst(wireName: r'CAPACITY_REDUCED')
  static const AcademicResourceBookingDtoReasonsEnum CAPACITY_REDUCED =
      _$academicResourceBookingDtoReasonsEnum_CAPACITY_REDUCED;
  @BuiltValueEnumConst(wireName: r'KIND_CHANGED')
  static const AcademicResourceBookingDtoReasonsEnum KIND_CHANGED =
      _$academicResourceBookingDtoReasonsEnum_KIND_CHANGED;
  @BuiltValueEnumConst(wireName: r'AVAILABILITY_NOT_DECLARED')
  static const AcademicResourceBookingDtoReasonsEnum AVAILABILITY_NOT_DECLARED =
      _$academicResourceBookingDtoReasonsEnum_AVAILABILITY_NOT_DECLARED;
  @BuiltValueEnumConst(wireName: r'OUTSIDE_AVAILABILITY')
  static const AcademicResourceBookingDtoReasonsEnum OUTSIDE_AVAILABILITY =
      _$academicResourceBookingDtoReasonsEnum_OUTSIDE_AVAILABILITY;
  @BuiltValueEnumConst(wireName: r'SAFETY_ASSERTION_EXPIRED')
  static const AcademicResourceBookingDtoReasonsEnum SAFETY_ASSERTION_EXPIRED =
      _$academicResourceBookingDtoReasonsEnum_SAFETY_ASSERTION_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SAFETY_ASSERTION_UNVERIFIED')
  static const AcademicResourceBookingDtoReasonsEnum
      SAFETY_ASSERTION_UNVERIFIED =
      _$academicResourceBookingDtoReasonsEnum_SAFETY_ASSERTION_UNVERIFIED;

  static Serializer<AcademicResourceBookingDtoReasonsEnum> get serializer =>
      _$academicResourceBookingDtoReasonsEnumSerializer;

  const AcademicResourceBookingDtoReasonsEnum._(String name) : super(name);

  static BuiltSet<AcademicResourceBookingDtoReasonsEnum> get values =>
      _$academicResourceBookingDtoReasonsEnumValues;
  static AcademicResourceBookingDtoReasonsEnum valueOf(String name) =>
      _$academicResourceBookingDtoReasonsEnumValueOf(name);
}
