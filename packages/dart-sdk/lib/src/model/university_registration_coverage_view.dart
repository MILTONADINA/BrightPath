//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_registration_coverage_families_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_registration_coverage_view.g.dart';

/// UniversityRegistrationCoverageView
///
/// Properties:
/// * [registrationApproved]
/// * [activatedFamilies]
/// * [coverage]
/// * [effects] - Always empty: the classification emits no effect
@BuiltValue()
abstract class UniversityRegistrationCoverageView
    implements
        Built<
          UniversityRegistrationCoverageView,
          UniversityRegistrationCoverageViewBuilder
        > {
  @BuiltValueField(wireName: r'registrationApproved')
  bool get registrationApproved;

  @BuiltValueField(wireName: r'activatedFamilies')
  BuiltList<UniversityRegistrationCoverageViewActivatedFamiliesEnum>
  get activatedFamilies;
  // enum activatedFamiliesEnum {  registration,  timetable,  attendance,  progression,  examination,  };

  @BuiltValueField(wireName: r'coverage')
  UniversityRegistrationCoverageFamiliesView get coverage;

  /// Always empty: the classification emits no effect
  @BuiltValueField(wireName: r'effects')
  BuiltList<String> get effects;

  UniversityRegistrationCoverageView._();

  factory UniversityRegistrationCoverageView([
    void updates(UniversityRegistrationCoverageViewBuilder b),
  ]) = _$UniversityRegistrationCoverageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityRegistrationCoverageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityRegistrationCoverageView> get serializer =>
      _$UniversityRegistrationCoverageViewSerializer();
}

class _$UniversityRegistrationCoverageViewSerializer
    implements PrimitiveSerializer<UniversityRegistrationCoverageView> {
  @override
  final Iterable<Type> types = const [
    UniversityRegistrationCoverageView,
    _$UniversityRegistrationCoverageView,
  ];

  @override
  final String wireName = r'UniversityRegistrationCoverageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityRegistrationCoverageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registrationApproved';
    yield serializers.serialize(
      object.registrationApproved,
      specifiedType: const FullType(bool),
    );
    yield r'activatedFamilies';
    yield serializers.serialize(
      object.activatedFamilies,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityRegistrationCoverageViewActivatedFamiliesEnum),
      ]),
    );
    yield r'coverage';
    yield serializers.serialize(
      object.coverage,
      specifiedType: const FullType(UniversityRegistrationCoverageFamiliesView),
    );
    yield r'effects';
    yield serializers.serialize(
      object.effects,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityRegistrationCoverageView object, {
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
    required UniversityRegistrationCoverageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registrationApproved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.registrationApproved = valueDes;
          break;
        case r'activatedFamilies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        UniversityRegistrationCoverageViewActivatedFamiliesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    UniversityRegistrationCoverageViewActivatedFamiliesEnum
                  >;
          result.activatedFamilies.replace(valueDes);
          break;
        case r'coverage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityRegistrationCoverageFamiliesView,
                    ),
                  )
                  as UniversityRegistrationCoverageFamiliesView;
          result.coverage.replace(valueDes);
          break;
        case r'effects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.effects.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityRegistrationCoverageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityRegistrationCoverageViewBuilder();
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

class UniversityRegistrationCoverageViewActivatedFamiliesEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const UniversityRegistrationCoverageViewActivatedFamiliesEnum
  registration =
      _$universityRegistrationCoverageViewActivatedFamiliesEnum_registration;
  @BuiltValueEnumConst(wireName: r'timetable')
  static const UniversityRegistrationCoverageViewActivatedFamiliesEnum
  timetable =
      _$universityRegistrationCoverageViewActivatedFamiliesEnum_timetable;
  @BuiltValueEnumConst(wireName: r'attendance')
  static const UniversityRegistrationCoverageViewActivatedFamiliesEnum
  attendance =
      _$universityRegistrationCoverageViewActivatedFamiliesEnum_attendance;
  @BuiltValueEnumConst(wireName: r'progression')
  static const UniversityRegistrationCoverageViewActivatedFamiliesEnum
  progression =
      _$universityRegistrationCoverageViewActivatedFamiliesEnum_progression;
  @BuiltValueEnumConst(wireName: r'examination')
  static const UniversityRegistrationCoverageViewActivatedFamiliesEnum
  examination =
      _$universityRegistrationCoverageViewActivatedFamiliesEnum_examination;

  static Serializer<UniversityRegistrationCoverageViewActivatedFamiliesEnum>
  get serializer =>
      _$universityRegistrationCoverageViewActivatedFamiliesEnumSerializer;

  const UniversityRegistrationCoverageViewActivatedFamiliesEnum._(String name)
    : super(name);

  static BuiltSet<UniversityRegistrationCoverageViewActivatedFamiliesEnum>
  get values => _$universityRegistrationCoverageViewActivatedFamiliesEnumValues;
  static UniversityRegistrationCoverageViewActivatedFamiliesEnum valueOf(
    String name,
  ) => _$universityRegistrationCoverageViewActivatedFamiliesEnumValueOf(name);
}
