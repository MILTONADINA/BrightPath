//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_policy_version_response_view.g.dart';

/// ConductPolicyVersionResponseView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [jurisdiction]
/// * [effectiveFrom]
/// * [effectiveUntil]
/// * [appealWindowDays]
/// * [proofStandard]
/// * [aggregateMinCellSize]
/// * [allowedOutcomeTypes]
@BuiltValue()
abstract class ConductPolicyVersionResponseView
    implements
        Built<
          ConductPolicyVersionResponseView,
          ConductPolicyVersionResponseViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_until')
  DateTime? get effectiveUntil;

  @BuiltValueField(wireName: r'appeal_window_days')
  int? get appealWindowDays;

  @BuiltValueField(wireName: r'proof_standard')
  String? get proofStandard;

  @BuiltValueField(wireName: r'aggregate_min_cell_size')
  int? get aggregateMinCellSize;

  @BuiltValueField(wireName: r'allowed_outcome_types')
  BuiltList<String> get allowedOutcomeTypes;

  ConductPolicyVersionResponseView._();

  factory ConductPolicyVersionResponseView([
    void updates(ConductPolicyVersionResponseViewBuilder b),
  ]) = _$ConductPolicyVersionResponseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductPolicyVersionResponseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductPolicyVersionResponseView> get serializer =>
      _$ConductPolicyVersionResponseViewSerializer();
}

class _$ConductPolicyVersionResponseViewSerializer
    implements PrimitiveSerializer<ConductPolicyVersionResponseView> {
  @override
  final Iterable<Type> types = const [
    ConductPolicyVersionResponseView,
    _$ConductPolicyVersionResponseView,
  ];

  @override
  final String wireName = r'ConductPolicyVersionResponseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductPolicyVersionResponseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_until';
    yield object.effectiveUntil == null
        ? null
        : serializers.serialize(
            object.effectiveUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'appeal_window_days';
    yield object.appealWindowDays == null
        ? null
        : serializers.serialize(
            object.appealWindowDays,
            specifiedType: const FullType.nullable(int),
          );
    yield r'proof_standard';
    yield object.proofStandard == null
        ? null
        : serializers.serialize(
            object.proofStandard,
            specifiedType: const FullType.nullable(String),
          );
    yield r'aggregate_min_cell_size';
    yield object.aggregateMinCellSize == null
        ? null
        : serializers.serialize(
            object.aggregateMinCellSize,
            specifiedType: const FullType.nullable(int),
          );
    yield r'allowed_outcome_types';
    yield serializers.serialize(
      object.allowedOutcomeTypes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductPolicyVersionResponseView object, {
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
    required ConductPolicyVersionResponseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveUntil = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.appealWindowDays = valueDes;
          break;
        case r'proof_standard':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.proofStandard = valueDes;
          break;
        case r'aggregate_min_cell_size':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.aggregateMinCellSize = valueDes;
          break;
        case r'allowed_outcome_types':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedOutcomeTypes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductPolicyVersionResponseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductPolicyVersionResponseViewBuilder();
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
