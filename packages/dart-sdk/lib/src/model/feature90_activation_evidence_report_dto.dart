//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/feature90_activation_evidence_case_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature90_activation_evidence_report_dto.g.dart';

/// Feature90ActivationEvidenceReportDto
///
/// Properties:
/// * [status]
/// * [issuanceEnabled] - True only when every case passed; official issuance is refused otherwise
/// * [blocking]
/// * [cases]
@BuiltValue()
abstract class Feature90ActivationEvidenceReportDto
    implements
        Built<
          Feature90ActivationEvidenceReportDto,
          Feature90ActivationEvidenceReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  Feature90ActivationEvidenceReportDtoStatusEnum get status;
  // enum statusEnum {  ready,  blocked,  };

  /// True only when every case passed; official issuance is refused otherwise
  @BuiltValueField(wireName: r'issuance_enabled')
  bool get issuanceEnabled;

  @BuiltValueField(wireName: r'blocking')
  BuiltList<Feature90ActivationEvidenceCaseDto> get blocking;

  @BuiltValueField(wireName: r'cases')
  BuiltList<Feature90ActivationEvidenceCaseDto> get cases;

  Feature90ActivationEvidenceReportDto._();

  factory Feature90ActivationEvidenceReportDto([
    void updates(Feature90ActivationEvidenceReportDtoBuilder b),
  ]) = _$Feature90ActivationEvidenceReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature90ActivationEvidenceReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature90ActivationEvidenceReportDto> get serializer =>
      _$Feature90ActivationEvidenceReportDtoSerializer();
}

class _$Feature90ActivationEvidenceReportDtoSerializer
    implements PrimitiveSerializer<Feature90ActivationEvidenceReportDto> {
  @override
  final Iterable<Type> types = const [
    Feature90ActivationEvidenceReportDto,
    _$Feature90ActivationEvidenceReportDto,
  ];

  @override
  final String wireName = r'Feature90ActivationEvidenceReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature90ActivationEvidenceReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        Feature90ActivationEvidenceReportDtoStatusEnum,
      ),
    );
    yield r'issuance_enabled';
    yield serializers.serialize(
      object.issuanceEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'blocking';
    yield serializers.serialize(
      object.blocking,
      specifiedType: const FullType(BuiltList, [
        FullType(Feature90ActivationEvidenceCaseDto),
      ]),
    );
    yield r'cases';
    yield serializers.serialize(
      object.cases,
      specifiedType: const FullType(BuiltList, [
        FullType(Feature90ActivationEvidenceCaseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature90ActivationEvidenceReportDto object, {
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
    required Feature90ActivationEvidenceReportDtoBuilder result,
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
                      Feature90ActivationEvidenceReportDtoStatusEnum,
                    ),
                  )
                  as Feature90ActivationEvidenceReportDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'issuance_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.issuanceEnabled = valueDes;
          break;
        case r'blocking':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(Feature90ActivationEvidenceCaseDto),
                    ]),
                  )
                  as BuiltList<Feature90ActivationEvidenceCaseDto>;
          result.blocking.replace(valueDes);
          break;
        case r'cases':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(Feature90ActivationEvidenceCaseDto),
                    ]),
                  )
                  as BuiltList<Feature90ActivationEvidenceCaseDto>;
          result.cases.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature90ActivationEvidenceReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature90ActivationEvidenceReportDtoBuilder();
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

class Feature90ActivationEvidenceReportDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ready')
  static const Feature90ActivationEvidenceReportDtoStatusEnum ready =
      _$feature90ActivationEvidenceReportDtoStatusEnum_ready;
  @BuiltValueEnumConst(wireName: r'blocked')
  static const Feature90ActivationEvidenceReportDtoStatusEnum blocked =
      _$feature90ActivationEvidenceReportDtoStatusEnum_blocked;

  static Serializer<Feature90ActivationEvidenceReportDtoStatusEnum>
  get serializer => _$feature90ActivationEvidenceReportDtoStatusEnumSerializer;

  const Feature90ActivationEvidenceReportDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<Feature90ActivationEvidenceReportDtoStatusEnum> get values =>
      _$feature90ActivationEvidenceReportDtoStatusEnumValues;
  static Feature90ActivationEvidenceReportDtoStatusEnum valueOf(String name) =>
      _$feature90ActivationEvidenceReportDtoStatusEnumValueOf(name);
}
