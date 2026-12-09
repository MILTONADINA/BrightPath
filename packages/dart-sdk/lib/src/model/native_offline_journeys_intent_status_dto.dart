//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_intent_status_dto.g.dart';

/// NativeOfflineJourneysIntentStatusDto
///
/// Properties:
/// * [intentId]
/// * [catalogueOperationId]
/// * [state]
/// * [effectIds] - Server-issued effect ids
/// * [reconciliationId]
/// * [updatedAt]
@BuiltValue()
abstract class NativeOfflineJourneysIntentStatusDto
    implements
        Built<
          NativeOfflineJourneysIntentStatusDto,
          NativeOfflineJourneysIntentStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'state')
  NativeOfflineJourneysIntentStatusDtoStateEnum get state;
  // enum stateEnum {  received,  committed,  indeterminate,  failed,  };

  /// Server-issued effect ids
  @BuiltValueField(wireName: r'effect_ids')
  BuiltList<String> get effectIds;

  @BuiltValueField(wireName: r'reconciliation_id')
  String get reconciliationId;

  @BuiltValueField(wireName: r'updated_at')
  String get updatedAt;

  NativeOfflineJourneysIntentStatusDto._();

  factory NativeOfflineJourneysIntentStatusDto([
    void updates(NativeOfflineJourneysIntentStatusDtoBuilder b),
  ]) = _$NativeOfflineJourneysIntentStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysIntentStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysIntentStatusDto> get serializer =>
      _$NativeOfflineJourneysIntentStatusDtoSerializer();
}

class _$NativeOfflineJourneysIntentStatusDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysIntentStatusDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysIntentStatusDto,
    _$NativeOfflineJourneysIntentStatusDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysIntentStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysIntentStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        NativeOfflineJourneysIntentStatusDtoStateEnum,
      ),
    );
    yield r'effect_ids';
    yield serializers.serialize(
      object.effectIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'reconciliation_id';
    yield serializers.serialize(
      object.reconciliationId,
      specifiedType: const FullType(String),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeOfflineJourneysIntentStatusDto object, {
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
    required NativeOfflineJourneysIntentStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysIntentStatusDtoStateEnum,
                    ),
                  )
                  as NativeOfflineJourneysIntentStatusDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effect_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.effectIds.replace(valueDes);
          break;
        case r'reconciliation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reconciliationId = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeOfflineJourneysIntentStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysIntentStatusDtoBuilder();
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

class NativeOfflineJourneysIntentStatusDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const NativeOfflineJourneysIntentStatusDtoStateEnum received =
      _$nativeOfflineJourneysIntentStatusDtoStateEnum_received;
  @BuiltValueEnumConst(wireName: r'committed')
  static const NativeOfflineJourneysIntentStatusDtoStateEnum committed =
      _$nativeOfflineJourneysIntentStatusDtoStateEnum_committed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const NativeOfflineJourneysIntentStatusDtoStateEnum indeterminate =
      _$nativeOfflineJourneysIntentStatusDtoStateEnum_indeterminate;
  @BuiltValueEnumConst(wireName: r'failed')
  static const NativeOfflineJourneysIntentStatusDtoStateEnum failed =
      _$nativeOfflineJourneysIntentStatusDtoStateEnum_failed;

  static Serializer<NativeOfflineJourneysIntentStatusDtoStateEnum>
  get serializer => _$nativeOfflineJourneysIntentStatusDtoStateEnumSerializer;

  const NativeOfflineJourneysIntentStatusDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysIntentStatusDtoStateEnum> get values =>
      _$nativeOfflineJourneysIntentStatusDtoStateEnumValues;
  static NativeOfflineJourneysIntentStatusDtoStateEnum valueOf(String name) =>
      _$nativeOfflineJourneysIntentStatusDtoStateEnumValueOf(name);
}
