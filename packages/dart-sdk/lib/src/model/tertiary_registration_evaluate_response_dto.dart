//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_registration_evaluate_window_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_evaluate_versions_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_evaluate_offering_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_evaluate_response_dto.g.dart';

/// TertiaryRegistrationEvaluateResponseDto
///
/// Properties:
/// * [status]
/// * [studentId]
/// * [academicYearId]
/// * [semester]
/// * [membershipVersion] - Membership version to pass back as base_version on submit
/// * [validatedVersions]
/// * [window]
/// * [eligible] - True only when no offering has a failing predicate
/// * [offerings]
@BuiltValue()
abstract class TertiaryRegistrationEvaluateResponseDto
    implements
        Built<
          TertiaryRegistrationEvaluateResponseDto,
          TertiaryRegistrationEvaluateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  TertiaryRegistrationEvaluateResponseDtoStatusEnum get status;
  // enum statusEnum {  evaluated,  };

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Membership version to pass back as base_version on submit
  @BuiltValueField(wireName: r'membership_version')
  num get membershipVersion;

  @BuiltValueField(wireName: r'validated_versions')
  TertiaryRegistrationEvaluateVersionsDto get validatedVersions;

  @BuiltValueField(wireName: r'window')
  TertiaryRegistrationEvaluateWindowDto get window;

  /// True only when no offering has a failing predicate
  @BuiltValueField(wireName: r'eligible')
  bool get eligible;

  @BuiltValueField(wireName: r'offerings')
  BuiltList<TertiaryRegistrationEvaluateOfferingDto> get offerings;

  TertiaryRegistrationEvaluateResponseDto._();

  factory TertiaryRegistrationEvaluateResponseDto([
    void updates(TertiaryRegistrationEvaluateResponseDtoBuilder b),
  ]) = _$TertiaryRegistrationEvaluateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationEvaluateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationEvaluateResponseDto> get serializer =>
      _$TertiaryRegistrationEvaluateResponseDtoSerializer();
}

class _$TertiaryRegistrationEvaluateResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationEvaluateResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationEvaluateResponseDto,
    _$TertiaryRegistrationEvaluateResponseDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationEvaluateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationEvaluateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryRegistrationEvaluateResponseDtoStatusEnum,
      ),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    yield r'membership_version';
    yield serializers.serialize(
      object.membershipVersion,
      specifiedType: const FullType(num),
    );
    yield r'validated_versions';
    yield serializers.serialize(
      object.validatedVersions,
      specifiedType: const FullType(TertiaryRegistrationEvaluateVersionsDto),
    );
    yield r'window';
    yield serializers.serialize(
      object.window,
      specifiedType: const FullType(TertiaryRegistrationEvaluateWindowDto),
    );
    yield r'eligible';
    yield serializers.serialize(
      object.eligible,
      specifiedType: const FullType(bool),
    );
    yield r'offerings';
    yield serializers.serialize(
      object.offerings,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryRegistrationEvaluateOfferingDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationEvaluateResponseDto object, {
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
    required TertiaryRegistrationEvaluateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationEvaluateResponseDtoStatusEnum,
                    ),
                  )
                  as TertiaryRegistrationEvaluateResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'membership_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.membershipVersion = valueDes;
          break;
        case r'validated_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationEvaluateVersionsDto,
                    ),
                  )
                  as TertiaryRegistrationEvaluateVersionsDto;
          result.validatedVersions.replace(valueDes);
          break;
        case r'window':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationEvaluateWindowDto,
                    ),
                  )
                  as TertiaryRegistrationEvaluateWindowDto;
          result.window.replace(valueDes);
          break;
        case r'eligible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.eligible = valueDes;
          break;
        case r'offerings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationEvaluateOfferingDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationEvaluateOfferingDto>;
          result.offerings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationEvaluateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationEvaluateResponseDtoBuilder();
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

class TertiaryRegistrationEvaluateResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'evaluated')
  static const TertiaryRegistrationEvaluateResponseDtoStatusEnum evaluated =
      _$tertiaryRegistrationEvaluateResponseDtoStatusEnum_evaluated;

  static Serializer<TertiaryRegistrationEvaluateResponseDtoStatusEnum>
  get serializer =>
      _$tertiaryRegistrationEvaluateResponseDtoStatusEnumSerializer;

  const TertiaryRegistrationEvaluateResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationEvaluateResponseDtoStatusEnum>
  get values => _$tertiaryRegistrationEvaluateResponseDtoStatusEnumValues;
  static TertiaryRegistrationEvaluateResponseDtoStatusEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationEvaluateResponseDtoStatusEnumValueOf(name);
}
