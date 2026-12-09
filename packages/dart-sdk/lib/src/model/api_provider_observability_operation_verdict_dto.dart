//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_operation_verdict_dto.g.dart';

/// ApiProviderObservabilityOperationVerdictDto
///
/// Properties:
/// * [operationId]
/// * [acceptance]
/// * [completion]
/// * [links] - Status per chain link (requirement, acceptance, decision, implementation, evidence, signal, recovery)
/// * [evidence]
/// * [reasons]
@BuiltValue()
abstract class ApiProviderObservabilityOperationVerdictDto
    implements
        Built<
          ApiProviderObservabilityOperationVerdictDto,
          ApiProviderObservabilityOperationVerdictDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'acceptance')
  ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum get acceptance;
  // enum acceptanceEnum {  accepted,  incomplete,  };

  @BuiltValueField(wireName: r'completion')
  ApiProviderObservabilityOperationVerdictDtoCompletionEnum get completion;
  // enum completionEnum {  complete,  incomplete,  };

  /// Status per chain link (requirement, acceptance, decision, implementation, evidence, signal, recovery)
  @BuiltValueField(wireName: r'links')
  BuiltMap<String, ApiProviderObservabilityOperationVerdictDtoLinksEnum>
  get links;
  // enum linksEnum {  present,  missing,  stale,  };

  @BuiltValueField(wireName: r'evidence')
  BuiltMap<String, ApiProviderObservabilityOperationVerdictDtoEvidenceEnum>
  get evidence;
  // enum evidenceEnum {  present,  missing,  stale,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  ApiProviderObservabilityOperationVerdictDto._();

  factory ApiProviderObservabilityOperationVerdictDto([
    void updates(ApiProviderObservabilityOperationVerdictDtoBuilder b),
  ]) = _$ApiProviderObservabilityOperationVerdictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityOperationVerdictDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityOperationVerdictDto>
  get serializer => _$ApiProviderObservabilityOperationVerdictDtoSerializer();
}

class _$ApiProviderObservabilityOperationVerdictDtoSerializer
    implements
        PrimitiveSerializer<ApiProviderObservabilityOperationVerdictDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityOperationVerdictDto,
    _$ApiProviderObservabilityOperationVerdictDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilityOperationVerdictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityOperationVerdictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'acceptance';
    yield serializers.serialize(
      object.acceptance,
      specifiedType: const FullType(
        ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum,
      ),
    );
    yield r'completion';
    yield serializers.serialize(
      object.completion,
      specifiedType: const FullType(
        ApiProviderObservabilityOperationVerdictDtoCompletionEnum,
      ),
    );
    yield r'links';
    yield serializers.serialize(
      object.links,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(ApiProviderObservabilityOperationVerdictDtoLinksEnum),
      ]),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(ApiProviderObservabilityOperationVerdictDtoEvidenceEnum),
      ]),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityOperationVerdictDto object, {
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
    required ApiProviderObservabilityOperationVerdictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'acceptance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum,
                    ),
                  )
                  as ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum;
          result.acceptance = valueDes;
          break;
        case r'completion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityOperationVerdictDtoCompletionEnum,
                    ),
                  )
                  as ApiProviderObservabilityOperationVerdictDtoCompletionEnum;
          result.completion = valueDes;
          break;
        case r'links':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(
                        ApiProviderObservabilityOperationVerdictDtoLinksEnum,
                      ),
                    ]),
                  )
                  as BuiltMap<
                    String,
                    ApiProviderObservabilityOperationVerdictDtoLinksEnum
                  >;
          result.links.replace(valueDes);
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(
                        ApiProviderObservabilityOperationVerdictDtoEvidenceEnum,
                      ),
                    ]),
                  )
                  as BuiltMap<
                    String,
                    ApiProviderObservabilityOperationVerdictDtoEvidenceEnum
                  >;
          result.evidence.replace(valueDes);
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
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
  ApiProviderObservabilityOperationVerdictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityOperationVerdictDtoBuilder();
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

class ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum
  accepted =
      _$apiProviderObservabilityOperationVerdictDtoAcceptanceEnum_accepted;
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum
  incomplete =
      _$apiProviderObservabilityOperationVerdictDtoAcceptanceEnum_incomplete;

  static Serializer<ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum>
  get serializer =>
      _$apiProviderObservabilityOperationVerdictDtoAcceptanceEnumSerializer;

  const ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum>
  get values =>
      _$apiProviderObservabilityOperationVerdictDtoAcceptanceEnumValues;
  static ApiProviderObservabilityOperationVerdictDtoAcceptanceEnum valueOf(
    String name,
  ) => _$apiProviderObservabilityOperationVerdictDtoAcceptanceEnumValueOf(name);
}

class ApiProviderObservabilityOperationVerdictDtoCompletionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'complete')
  static const ApiProviderObservabilityOperationVerdictDtoCompletionEnum
  complete =
      _$apiProviderObservabilityOperationVerdictDtoCompletionEnum_complete;
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const ApiProviderObservabilityOperationVerdictDtoCompletionEnum
  incomplete =
      _$apiProviderObservabilityOperationVerdictDtoCompletionEnum_incomplete;

  static Serializer<ApiProviderObservabilityOperationVerdictDtoCompletionEnum>
  get serializer =>
      _$apiProviderObservabilityOperationVerdictDtoCompletionEnumSerializer;

  const ApiProviderObservabilityOperationVerdictDtoCompletionEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityOperationVerdictDtoCompletionEnum>
  get values =>
      _$apiProviderObservabilityOperationVerdictDtoCompletionEnumValues;
  static ApiProviderObservabilityOperationVerdictDtoCompletionEnum valueOf(
    String name,
  ) => _$apiProviderObservabilityOperationVerdictDtoCompletionEnumValueOf(name);
}

class ApiProviderObservabilityOperationVerdictDtoLinksEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const ApiProviderObservabilityOperationVerdictDtoLinksEnum present =
      _$apiProviderObservabilityOperationVerdictDtoLinksEnum_present;
  @BuiltValueEnumConst(wireName: r'missing')
  static const ApiProviderObservabilityOperationVerdictDtoLinksEnum missing =
      _$apiProviderObservabilityOperationVerdictDtoLinksEnum_missing;
  @BuiltValueEnumConst(wireName: r'stale')
  static const ApiProviderObservabilityOperationVerdictDtoLinksEnum stale =
      _$apiProviderObservabilityOperationVerdictDtoLinksEnum_stale;

  static Serializer<ApiProviderObservabilityOperationVerdictDtoLinksEnum>
  get serializer =>
      _$apiProviderObservabilityOperationVerdictDtoLinksEnumSerializer;

  const ApiProviderObservabilityOperationVerdictDtoLinksEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityOperationVerdictDtoLinksEnum>
  get values => _$apiProviderObservabilityOperationVerdictDtoLinksEnumValues;
  static ApiProviderObservabilityOperationVerdictDtoLinksEnum valueOf(
    String name,
  ) => _$apiProviderObservabilityOperationVerdictDtoLinksEnumValueOf(name);
}

class ApiProviderObservabilityOperationVerdictDtoEvidenceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const ApiProviderObservabilityOperationVerdictDtoEvidenceEnum present =
      _$apiProviderObservabilityOperationVerdictDtoEvidenceEnum_present;
  @BuiltValueEnumConst(wireName: r'missing')
  static const ApiProviderObservabilityOperationVerdictDtoEvidenceEnum missing =
      _$apiProviderObservabilityOperationVerdictDtoEvidenceEnum_missing;
  @BuiltValueEnumConst(wireName: r'stale')
  static const ApiProviderObservabilityOperationVerdictDtoEvidenceEnum stale =
      _$apiProviderObservabilityOperationVerdictDtoEvidenceEnum_stale;

  static Serializer<ApiProviderObservabilityOperationVerdictDtoEvidenceEnum>
  get serializer =>
      _$apiProviderObservabilityOperationVerdictDtoEvidenceEnumSerializer;

  const ApiProviderObservabilityOperationVerdictDtoEvidenceEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityOperationVerdictDtoEvidenceEnum>
  get values => _$apiProviderObservabilityOperationVerdictDtoEvidenceEnumValues;
  static ApiProviderObservabilityOperationVerdictDtoEvidenceEnum valueOf(
    String name,
  ) => _$apiProviderObservabilityOperationVerdictDtoEvidenceEnumValueOf(name);
}
