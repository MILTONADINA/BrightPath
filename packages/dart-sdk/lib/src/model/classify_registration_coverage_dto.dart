//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/registration_coverage_mappings_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'classify_registration_coverage_dto.g.dart';

/// ClassifyRegistrationCoverageDto
///
/// Properties:
/// * [approved] - Families whose own approval has been granted
/// * [claims] - Coverage the proposal asks to claim for each family
/// * [mappings]
@BuiltValue()
abstract class ClassifyRegistrationCoverageDto
    implements
        Built<
          ClassifyRegistrationCoverageDto,
          ClassifyRegistrationCoverageDtoBuilder
        > {
  /// Families whose own approval has been granted
  @BuiltValueField(wireName: r'approved')
  BuiltList<ClassifyRegistrationCoverageDtoApprovedEnum> get approved;
  // enum approvedEnum {  registration,  timetable,  attendance,  progression,  examination,  };

  /// Coverage the proposal asks to claim for each family
  @BuiltValueField(wireName: r'claims')
  BuiltList<ClassifyRegistrationCoverageDtoClaimsEnum> get claims;
  // enum claimsEnum {  registration,  timetable,  attendance,  progression,  examination,  };

  @BuiltValueField(wireName: r'mappings')
  RegistrationCoverageMappingsDto get mappings;

  ClassifyRegistrationCoverageDto._();

  factory ClassifyRegistrationCoverageDto([
    void updates(ClassifyRegistrationCoverageDtoBuilder b),
  ]) = _$ClassifyRegistrationCoverageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassifyRegistrationCoverageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassifyRegistrationCoverageDto> get serializer =>
      _$ClassifyRegistrationCoverageDtoSerializer();
}

class _$ClassifyRegistrationCoverageDtoSerializer
    implements PrimitiveSerializer<ClassifyRegistrationCoverageDto> {
  @override
  final Iterable<Type> types = const [
    ClassifyRegistrationCoverageDto,
    _$ClassifyRegistrationCoverageDto,
  ];

  @override
  final String wireName = r'ClassifyRegistrationCoverageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassifyRegistrationCoverageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approved';
    yield serializers.serialize(
      object.approved,
      specifiedType: const FullType(BuiltList, [
        FullType(ClassifyRegistrationCoverageDtoApprovedEnum),
      ]),
    );
    yield r'claims';
    yield serializers.serialize(
      object.claims,
      specifiedType: const FullType(BuiltList, [
        FullType(ClassifyRegistrationCoverageDtoClaimsEnum),
      ]),
    );
    yield r'mappings';
    yield serializers.serialize(
      object.mappings,
      specifiedType: const FullType(RegistrationCoverageMappingsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassifyRegistrationCoverageDto object, {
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
    required ClassifyRegistrationCoverageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ClassifyRegistrationCoverageDtoApprovedEnum),
                    ]),
                  )
                  as BuiltList<ClassifyRegistrationCoverageDtoApprovedEnum>;
          result.approved.replace(valueDes);
          break;
        case r'claims':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ClassifyRegistrationCoverageDtoClaimsEnum),
                    ]),
                  )
                  as BuiltList<ClassifyRegistrationCoverageDtoClaimsEnum>;
          result.claims.replace(valueDes);
          break;
        case r'mappings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RegistrationCoverageMappingsDto,
                    ),
                  )
                  as RegistrationCoverageMappingsDto;
          result.mappings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassifyRegistrationCoverageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassifyRegistrationCoverageDtoBuilder();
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

class ClassifyRegistrationCoverageDtoApprovedEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const ClassifyRegistrationCoverageDtoApprovedEnum registration =
      _$classifyRegistrationCoverageDtoApprovedEnum_registration;
  @BuiltValueEnumConst(wireName: r'timetable')
  static const ClassifyRegistrationCoverageDtoApprovedEnum timetable =
      _$classifyRegistrationCoverageDtoApprovedEnum_timetable;
  @BuiltValueEnumConst(wireName: r'attendance')
  static const ClassifyRegistrationCoverageDtoApprovedEnum attendance =
      _$classifyRegistrationCoverageDtoApprovedEnum_attendance;
  @BuiltValueEnumConst(wireName: r'progression')
  static const ClassifyRegistrationCoverageDtoApprovedEnum progression =
      _$classifyRegistrationCoverageDtoApprovedEnum_progression;
  @BuiltValueEnumConst(wireName: r'examination')
  static const ClassifyRegistrationCoverageDtoApprovedEnum examination =
      _$classifyRegistrationCoverageDtoApprovedEnum_examination;

  static Serializer<ClassifyRegistrationCoverageDtoApprovedEnum>
  get serializer => _$classifyRegistrationCoverageDtoApprovedEnumSerializer;

  const ClassifyRegistrationCoverageDtoApprovedEnum._(String name)
    : super(name);

  static BuiltSet<ClassifyRegistrationCoverageDtoApprovedEnum> get values =>
      _$classifyRegistrationCoverageDtoApprovedEnumValues;
  static ClassifyRegistrationCoverageDtoApprovedEnum valueOf(String name) =>
      _$classifyRegistrationCoverageDtoApprovedEnumValueOf(name);
}

class ClassifyRegistrationCoverageDtoClaimsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const ClassifyRegistrationCoverageDtoClaimsEnum registration =
      _$classifyRegistrationCoverageDtoClaimsEnum_registration;
  @BuiltValueEnumConst(wireName: r'timetable')
  static const ClassifyRegistrationCoverageDtoClaimsEnum timetable =
      _$classifyRegistrationCoverageDtoClaimsEnum_timetable;
  @BuiltValueEnumConst(wireName: r'attendance')
  static const ClassifyRegistrationCoverageDtoClaimsEnum attendance =
      _$classifyRegistrationCoverageDtoClaimsEnum_attendance;
  @BuiltValueEnumConst(wireName: r'progression')
  static const ClassifyRegistrationCoverageDtoClaimsEnum progression =
      _$classifyRegistrationCoverageDtoClaimsEnum_progression;
  @BuiltValueEnumConst(wireName: r'examination')
  static const ClassifyRegistrationCoverageDtoClaimsEnum examination =
      _$classifyRegistrationCoverageDtoClaimsEnum_examination;

  static Serializer<ClassifyRegistrationCoverageDtoClaimsEnum> get serializer =>
      _$classifyRegistrationCoverageDtoClaimsEnumSerializer;

  const ClassifyRegistrationCoverageDtoClaimsEnum._(String name) : super(name);

  static BuiltSet<ClassifyRegistrationCoverageDtoClaimsEnum> get values =>
      _$classifyRegistrationCoverageDtoClaimsEnumValues;
  static ClassifyRegistrationCoverageDtoClaimsEnum valueOf(String name) =>
      _$classifyRegistrationCoverageDtoClaimsEnumValueOf(name);
}
