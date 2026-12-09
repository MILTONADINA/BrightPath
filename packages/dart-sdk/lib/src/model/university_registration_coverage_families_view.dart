//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_registration_coverage_families_view.g.dart';

/// UniversityRegistrationCoverageFamiliesView
///
/// Properties:
/// * [registration]
/// * [timetable]
/// * [attendance]
/// * [progression]
/// * [examination]
@BuiltValue()
abstract class UniversityRegistrationCoverageFamiliesView
    implements
        Built<
          UniversityRegistrationCoverageFamiliesView,
          UniversityRegistrationCoverageFamiliesViewBuilder
        > {
  @BuiltValueField(wireName: r'registration')
  UniversityRegistrationCoverageFamiliesViewRegistrationEnum get registration;
  // enum registrationEnum {  covered,  refused_mapping_missing,  not_claimed,  };

  @BuiltValueField(wireName: r'timetable')
  UniversityRegistrationCoverageFamiliesViewTimetableEnum get timetable;
  // enum timetableEnum {  covered,  refused_mapping_missing,  not_claimed,  };

  @BuiltValueField(wireName: r'attendance')
  UniversityRegistrationCoverageFamiliesViewAttendanceEnum get attendance;
  // enum attendanceEnum {  covered,  refused_mapping_missing,  not_claimed,  };

  @BuiltValueField(wireName: r'progression')
  UniversityRegistrationCoverageFamiliesViewProgressionEnum get progression;
  // enum progressionEnum {  covered,  refused_mapping_missing,  not_claimed,  };

  @BuiltValueField(wireName: r'examination')
  UniversityRegistrationCoverageFamiliesViewExaminationEnum get examination;
  // enum examinationEnum {  covered,  refused_mapping_missing,  not_claimed,  };

  UniversityRegistrationCoverageFamiliesView._();

  factory UniversityRegistrationCoverageFamiliesView([
    void updates(UniversityRegistrationCoverageFamiliesViewBuilder b),
  ]) = _$UniversityRegistrationCoverageFamiliesView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityRegistrationCoverageFamiliesViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityRegistrationCoverageFamiliesView>
  get serializer => _$UniversityRegistrationCoverageFamiliesViewSerializer();
}

class _$UniversityRegistrationCoverageFamiliesViewSerializer
    implements PrimitiveSerializer<UniversityRegistrationCoverageFamiliesView> {
  @override
  final Iterable<Type> types = const [
    UniversityRegistrationCoverageFamiliesView,
    _$UniversityRegistrationCoverageFamiliesView,
  ];

  @override
  final String wireName = r'UniversityRegistrationCoverageFamiliesView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityRegistrationCoverageFamiliesView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registration';
    yield serializers.serialize(
      object.registration,
      specifiedType: const FullType(
        UniversityRegistrationCoverageFamiliesViewRegistrationEnum,
      ),
    );
    yield r'timetable';
    yield serializers.serialize(
      object.timetable,
      specifiedType: const FullType(
        UniversityRegistrationCoverageFamiliesViewTimetableEnum,
      ),
    );
    yield r'attendance';
    yield serializers.serialize(
      object.attendance,
      specifiedType: const FullType(
        UniversityRegistrationCoverageFamiliesViewAttendanceEnum,
      ),
    );
    yield r'progression';
    yield serializers.serialize(
      object.progression,
      specifiedType: const FullType(
        UniversityRegistrationCoverageFamiliesViewProgressionEnum,
      ),
    );
    yield r'examination';
    yield serializers.serialize(
      object.examination,
      specifiedType: const FullType(
        UniversityRegistrationCoverageFamiliesViewExaminationEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityRegistrationCoverageFamiliesView object, {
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
    required UniversityRegistrationCoverageFamiliesViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesViewRegistrationEnum,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesViewRegistrationEnum;
          result.registration = valueDes;
          break;
        case r'timetable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesViewTimetableEnum,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesViewTimetableEnum;
          result.timetable = valueDes;
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesViewAttendanceEnum,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesViewAttendanceEnum;
          result.attendance = valueDes;
          break;
        case r'progression':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesViewProgressionEnum,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesViewProgressionEnum;
          result.progression = valueDes;
          break;
        case r'examination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesViewExaminationEnum,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesViewExaminationEnum;
          result.examination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityRegistrationCoverageFamiliesView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityRegistrationCoverageFamiliesViewBuilder();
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

class UniversityRegistrationCoverageFamiliesViewRegistrationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'covered')
  static const UniversityRegistrationCoverageFamiliesViewRegistrationEnum
  covered =
      _$universityRegistrationCoverageFamiliesViewRegistrationEnum_covered;
  @BuiltValueEnumConst(wireName: r'refused_mapping_missing')
  static const UniversityRegistrationCoverageFamiliesViewRegistrationEnum
  refusedMappingMissing =
      _$universityRegistrationCoverageFamiliesViewRegistrationEnum_refusedMappingMissing;
  @BuiltValueEnumConst(wireName: r'not_claimed')
  static const UniversityRegistrationCoverageFamiliesViewRegistrationEnum
  notClaimed =
      _$universityRegistrationCoverageFamiliesViewRegistrationEnum_notClaimed;

  static Serializer<UniversityRegistrationCoverageFamiliesViewRegistrationEnum>
  get serializer =>
      _$universityRegistrationCoverageFamiliesViewRegistrationEnumSerializer;

  const UniversityRegistrationCoverageFamiliesViewRegistrationEnum._(
    String name,
  ) : super(name);

  static BuiltSet<UniversityRegistrationCoverageFamiliesViewRegistrationEnum>
  get values =>
      _$universityRegistrationCoverageFamiliesViewRegistrationEnumValues;
  static UniversityRegistrationCoverageFamiliesViewRegistrationEnum valueOf(
    String name,
  ) =>
      _$universityRegistrationCoverageFamiliesViewRegistrationEnumValueOf(name);
}

class UniversityRegistrationCoverageFamiliesViewTimetableEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'covered')
  static const UniversityRegistrationCoverageFamiliesViewTimetableEnum covered =
      _$universityRegistrationCoverageFamiliesViewTimetableEnum_covered;
  @BuiltValueEnumConst(wireName: r'refused_mapping_missing')
  static const UniversityRegistrationCoverageFamiliesViewTimetableEnum
  refusedMappingMissing =
      _$universityRegistrationCoverageFamiliesViewTimetableEnum_refusedMappingMissing;
  @BuiltValueEnumConst(wireName: r'not_claimed')
  static const UniversityRegistrationCoverageFamiliesViewTimetableEnum
  notClaimed =
      _$universityRegistrationCoverageFamiliesViewTimetableEnum_notClaimed;

  static Serializer<UniversityRegistrationCoverageFamiliesViewTimetableEnum>
  get serializer =>
      _$universityRegistrationCoverageFamiliesViewTimetableEnumSerializer;

  const UniversityRegistrationCoverageFamiliesViewTimetableEnum._(String name)
    : super(name);

  static BuiltSet<UniversityRegistrationCoverageFamiliesViewTimetableEnum>
  get values => _$universityRegistrationCoverageFamiliesViewTimetableEnumValues;
  static UniversityRegistrationCoverageFamiliesViewTimetableEnum valueOf(
    String name,
  ) => _$universityRegistrationCoverageFamiliesViewTimetableEnumValueOf(name);
}

class UniversityRegistrationCoverageFamiliesViewAttendanceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'covered')
  static const UniversityRegistrationCoverageFamiliesViewAttendanceEnum
  covered = _$universityRegistrationCoverageFamiliesViewAttendanceEnum_covered;
  @BuiltValueEnumConst(wireName: r'refused_mapping_missing')
  static const UniversityRegistrationCoverageFamiliesViewAttendanceEnum
  refusedMappingMissing =
      _$universityRegistrationCoverageFamiliesViewAttendanceEnum_refusedMappingMissing;
  @BuiltValueEnumConst(wireName: r'not_claimed')
  static const UniversityRegistrationCoverageFamiliesViewAttendanceEnum
  notClaimed =
      _$universityRegistrationCoverageFamiliesViewAttendanceEnum_notClaimed;

  static Serializer<UniversityRegistrationCoverageFamiliesViewAttendanceEnum>
  get serializer =>
      _$universityRegistrationCoverageFamiliesViewAttendanceEnumSerializer;

  const UniversityRegistrationCoverageFamiliesViewAttendanceEnum._(String name)
    : super(name);

  static BuiltSet<UniversityRegistrationCoverageFamiliesViewAttendanceEnum>
  get values =>
      _$universityRegistrationCoverageFamiliesViewAttendanceEnumValues;
  static UniversityRegistrationCoverageFamiliesViewAttendanceEnum valueOf(
    String name,
  ) => _$universityRegistrationCoverageFamiliesViewAttendanceEnumValueOf(name);
}

class UniversityRegistrationCoverageFamiliesViewProgressionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'covered')
  static const UniversityRegistrationCoverageFamiliesViewProgressionEnum
  covered = _$universityRegistrationCoverageFamiliesViewProgressionEnum_covered;
  @BuiltValueEnumConst(wireName: r'refused_mapping_missing')
  static const UniversityRegistrationCoverageFamiliesViewProgressionEnum
  refusedMappingMissing =
      _$universityRegistrationCoverageFamiliesViewProgressionEnum_refusedMappingMissing;
  @BuiltValueEnumConst(wireName: r'not_claimed')
  static const UniversityRegistrationCoverageFamiliesViewProgressionEnum
  notClaimed =
      _$universityRegistrationCoverageFamiliesViewProgressionEnum_notClaimed;

  static Serializer<UniversityRegistrationCoverageFamiliesViewProgressionEnum>
  get serializer =>
      _$universityRegistrationCoverageFamiliesViewProgressionEnumSerializer;

  const UniversityRegistrationCoverageFamiliesViewProgressionEnum._(String name)
    : super(name);

  static BuiltSet<UniversityRegistrationCoverageFamiliesViewProgressionEnum>
  get values =>
      _$universityRegistrationCoverageFamiliesViewProgressionEnumValues;
  static UniversityRegistrationCoverageFamiliesViewProgressionEnum valueOf(
    String name,
  ) => _$universityRegistrationCoverageFamiliesViewProgressionEnumValueOf(name);
}

class UniversityRegistrationCoverageFamiliesViewExaminationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'covered')
  static const UniversityRegistrationCoverageFamiliesViewExaminationEnum
  covered = _$universityRegistrationCoverageFamiliesViewExaminationEnum_covered;
  @BuiltValueEnumConst(wireName: r'refused_mapping_missing')
  static const UniversityRegistrationCoverageFamiliesViewExaminationEnum
  refusedMappingMissing =
      _$universityRegistrationCoverageFamiliesViewExaminationEnum_refusedMappingMissing;
  @BuiltValueEnumConst(wireName: r'not_claimed')
  static const UniversityRegistrationCoverageFamiliesViewExaminationEnum
  notClaimed =
      _$universityRegistrationCoverageFamiliesViewExaminationEnum_notClaimed;

  static Serializer<UniversityRegistrationCoverageFamiliesViewExaminationEnum>
  get serializer =>
      _$universityRegistrationCoverageFamiliesViewExaminationEnumSerializer;

  const UniversityRegistrationCoverageFamiliesViewExaminationEnum._(String name)
    : super(name);

  static BuiltSet<UniversityRegistrationCoverageFamiliesViewExaminationEnum>
  get values =>
      _$universityRegistrationCoverageFamiliesViewExaminationEnumValues;
  static UniversityRegistrationCoverageFamiliesViewExaminationEnum valueOf(
    String name,
  ) => _$universityRegistrationCoverageFamiliesViewExaminationEnumValueOf(name);
}
