//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature90_activation_case_recovery_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature90_activation_evidence_case_dto.g.dart';

/// Feature90ActivationEvidenceCaseDto
///
/// Properties:
/// * [code]
/// * [status]
/// * [detail]
/// * [expected] - Expected authoritative result or denial
/// * [signal] - Observable signal
/// * [containment]
/// * [recovery]
@BuiltValue()
abstract class Feature90ActivationEvidenceCaseDto
    implements
        Built<
          Feature90ActivationEvidenceCaseDto,
          Feature90ActivationEvidenceCaseDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'status')
  Feature90ActivationEvidenceCaseDtoStatusEnum get status;
  // enum statusEnum {  passed,  failed,  not_evidenced,  };

  @BuiltValueField(wireName: r'detail')
  String get detail;

  /// Expected authoritative result or denial
  @BuiltValueField(wireName: r'expected')
  String get expected;

  /// Observable signal
  @BuiltValueField(wireName: r'signal')
  String get signal;

  @BuiltValueField(wireName: r'containment')
  String get containment;

  @BuiltValueField(wireName: r'recovery')
  Feature90ActivationCaseRecoveryDto get recovery;

  Feature90ActivationEvidenceCaseDto._();

  factory Feature90ActivationEvidenceCaseDto([
    void updates(Feature90ActivationEvidenceCaseDtoBuilder b),
  ]) = _$Feature90ActivationEvidenceCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature90ActivationEvidenceCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature90ActivationEvidenceCaseDto> get serializer =>
      _$Feature90ActivationEvidenceCaseDtoSerializer();
}

class _$Feature90ActivationEvidenceCaseDtoSerializer
    implements PrimitiveSerializer<Feature90ActivationEvidenceCaseDto> {
  @override
  final Iterable<Type> types = const [
    Feature90ActivationEvidenceCaseDto,
    _$Feature90ActivationEvidenceCaseDto,
  ];

  @override
  final String wireName = r'Feature90ActivationEvidenceCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature90ActivationEvidenceCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        Feature90ActivationEvidenceCaseDtoStatusEnum,
      ),
    );
    yield r'detail';
    yield serializers.serialize(
      object.detail,
      specifiedType: const FullType(String),
    );
    yield r'expected';
    yield serializers.serialize(
      object.expected,
      specifiedType: const FullType(String),
    );
    yield r'signal';
    yield serializers.serialize(
      object.signal,
      specifiedType: const FullType(String),
    );
    yield r'containment';
    yield serializers.serialize(
      object.containment,
      specifiedType: const FullType(String),
    );
    yield r'recovery';
    yield serializers.serialize(
      object.recovery,
      specifiedType: const FullType(Feature90ActivationCaseRecoveryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature90ActivationEvidenceCaseDto object, {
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
    required Feature90ActivationEvidenceCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature90ActivationEvidenceCaseDtoStatusEnum,
                    ),
                  )
                  as Feature90ActivationEvidenceCaseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'detail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.detail = valueDes;
          break;
        case r'expected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expected = valueDes;
          break;
        case r'signal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signal = valueDes;
          break;
        case r'containment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.containment = valueDes;
          break;
        case r'recovery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature90ActivationCaseRecoveryDto,
                    ),
                  )
                  as Feature90ActivationCaseRecoveryDto;
          result.recovery.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature90ActivationEvidenceCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature90ActivationEvidenceCaseDtoBuilder();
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

class Feature90ActivationEvidenceCaseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'passed')
  static const Feature90ActivationEvidenceCaseDtoStatusEnum passed =
      _$feature90ActivationEvidenceCaseDtoStatusEnum_passed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const Feature90ActivationEvidenceCaseDtoStatusEnum failed =
      _$feature90ActivationEvidenceCaseDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'not_evidenced')
  static const Feature90ActivationEvidenceCaseDtoStatusEnum notEvidenced =
      _$feature90ActivationEvidenceCaseDtoStatusEnum_notEvidenced;

  static Serializer<Feature90ActivationEvidenceCaseDtoStatusEnum>
  get serializer => _$feature90ActivationEvidenceCaseDtoStatusEnumSerializer;

  const Feature90ActivationEvidenceCaseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<Feature90ActivationEvidenceCaseDtoStatusEnum> get values =>
      _$feature90ActivationEvidenceCaseDtoStatusEnumValues;
  static Feature90ActivationEvidenceCaseDtoStatusEnum valueOf(String name) =>
      _$feature90ActivationEvidenceCaseDtoStatusEnumValueOf(name);
}
