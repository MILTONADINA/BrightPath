//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/integrations_dependent_operation_verdict_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'integrations_provider_custody_report_dto.g.dart';

/// IntegrationsProviderCustodyReportDto
///
/// Properties:
/// * [provider]
/// * [providerStatus]
/// * [revalidationRequired]
/// * [bindingChanged]
/// * [decisionsInvalidated]
/// * [operations]
@BuiltValue()
abstract class IntegrationsProviderCustodyReportDto
    implements
        Built<
          IntegrationsProviderCustodyReportDto,
          IntegrationsProviderCustodyReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'provider_status')
  IntegrationsProviderCustodyReportDtoProviderStatusEnum get providerStatus;
  // enum providerStatusEnum {  CANDIDATE,  SANDBOX,  LIVE_PENDING_RELEASE,  ENABLED,  DISABLED,  NEEDS_REVALIDATION,  };

  @BuiltValueField(wireName: r'revalidation_required')
  bool get revalidationRequired;

  @BuiltValueField(wireName: r'binding_changed')
  BuiltList<String> get bindingChanged;

  @BuiltValueField(wireName: r'decisions_invalidated')
  num get decisionsInvalidated;

  @BuiltValueField(wireName: r'operations')
  BuiltList<IntegrationsDependentOperationVerdictDto> get operations;

  IntegrationsProviderCustodyReportDto._();

  factory IntegrationsProviderCustodyReportDto([
    void updates(IntegrationsProviderCustodyReportDtoBuilder b),
  ]) = _$IntegrationsProviderCustodyReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IntegrationsProviderCustodyReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IntegrationsProviderCustodyReportDto> get serializer =>
      _$IntegrationsProviderCustodyReportDtoSerializer();
}

class _$IntegrationsProviderCustodyReportDtoSerializer
    implements PrimitiveSerializer<IntegrationsProviderCustodyReportDto> {
  @override
  final Iterable<Type> types = const [
    IntegrationsProviderCustodyReportDto,
    _$IntegrationsProviderCustodyReportDto,
  ];

  @override
  final String wireName = r'IntegrationsProviderCustodyReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IntegrationsProviderCustodyReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'provider_status';
    yield serializers.serialize(
      object.providerStatus,
      specifiedType: const FullType(
        IntegrationsProviderCustodyReportDtoProviderStatusEnum,
      ),
    );
    yield r'revalidation_required';
    yield serializers.serialize(
      object.revalidationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'binding_changed';
    yield serializers.serialize(
      object.bindingChanged,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'decisions_invalidated';
    yield serializers.serialize(
      object.decisionsInvalidated,
      specifiedType: const FullType(num),
    );
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [
        FullType(IntegrationsDependentOperationVerdictDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IntegrationsProviderCustodyReportDto object, {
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
    required IntegrationsProviderCustodyReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'provider_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IntegrationsProviderCustodyReportDtoProviderStatusEnum,
                    ),
                  )
                  as IntegrationsProviderCustodyReportDtoProviderStatusEnum;
          result.providerStatus = valueDes;
          break;
        case r'revalidation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.revalidationRequired = valueDes;
          break;
        case r'binding_changed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.bindingChanged.replace(valueDes);
          break;
        case r'decisions_invalidated':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionsInvalidated = valueDes;
          break;
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IntegrationsDependentOperationVerdictDto),
                    ]),
                  )
                  as BuiltList<IntegrationsDependentOperationVerdictDto>;
          result.operations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IntegrationsProviderCustodyReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IntegrationsProviderCustodyReportDtoBuilder();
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

class IntegrationsProviderCustodyReportDtoProviderStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CANDIDATE')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum
  CANDIDATE =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_CANDIDATE;
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum SANDBOX =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE_PENDING_RELEASE')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum
  LIVE_PENDING_RELEASE =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_LIVE_PENDING_RELEASE;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum ENABLED =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum DISABLED =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'NEEDS_REVALIDATION')
  static const IntegrationsProviderCustodyReportDtoProviderStatusEnum
  NEEDS_REVALIDATION =
      _$integrationsProviderCustodyReportDtoProviderStatusEnum_NEEDS_REVALIDATION;

  static Serializer<IntegrationsProviderCustodyReportDtoProviderStatusEnum>
  get serializer =>
      _$integrationsProviderCustodyReportDtoProviderStatusEnumSerializer;

  const IntegrationsProviderCustodyReportDtoProviderStatusEnum._(String name)
    : super(name);

  static BuiltSet<IntegrationsProviderCustodyReportDtoProviderStatusEnum>
  get values => _$integrationsProviderCustodyReportDtoProviderStatusEnumValues;
  static IntegrationsProviderCustodyReportDtoProviderStatusEnum valueOf(
    String name,
  ) => _$integrationsProviderCustodyReportDtoProviderStatusEnumValueOf(name);
}
