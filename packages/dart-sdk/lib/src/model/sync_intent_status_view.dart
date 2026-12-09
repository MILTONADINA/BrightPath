//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_intent_status_view.g.dart';

/// SyncIntentStatusView
///
/// Properties:
/// * [intentId]
/// * [status]
/// * [operationId]
/// * [recordId]
/// * [conflictId] - Present only when status is CONFLICTED
@BuiltValue()
abstract class SyncIntentStatusView
    implements Built<SyncIntentStatusView, SyncIntentStatusViewBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'status')
  SyncIntentStatusViewStatusEnum get status;
  // enum statusEnum {  COMMITTED,  PENDING,  CONFLICTED,  CHANGED_AUTHORITY,  };

  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  /// Present only when status is CONFLICTED
  @BuiltValueField(wireName: r'conflict_id')
  String? get conflictId;

  SyncIntentStatusView._();

  factory SyncIntentStatusView([void updates(SyncIntentStatusViewBuilder b)]) =
      _$SyncIntentStatusView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncIntentStatusViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncIntentStatusView> get serializer =>
      _$SyncIntentStatusViewSerializer();
}

class _$SyncIntentStatusViewSerializer
    implements PrimitiveSerializer<SyncIntentStatusView> {
  @override
  final Iterable<Type> types = const [
    SyncIntentStatusView,
    _$SyncIntentStatusView,
  ];

  @override
  final String wireName = r'SyncIntentStatusView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncIntentStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SyncIntentStatusViewStatusEnum),
    );
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    if (object.conflictId != null) {
      yield r'conflict_id';
      yield serializers.serialize(
        object.conflictId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncIntentStatusView object, {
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
    required SyncIntentStatusViewBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncIntentStatusViewStatusEnum,
                    ),
                  )
                  as SyncIntentStatusViewStatusEnum;
          result.status = valueDes;
          break;
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'conflict_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncIntentStatusView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncIntentStatusViewBuilder();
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

class SyncIntentStatusViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const SyncIntentStatusViewStatusEnum COMMITTED =
      _$syncIntentStatusViewStatusEnum_COMMITTED;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const SyncIntentStatusViewStatusEnum PENDING =
      _$syncIntentStatusViewStatusEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'CONFLICTED')
  static const SyncIntentStatusViewStatusEnum CONFLICTED =
      _$syncIntentStatusViewStatusEnum_CONFLICTED;
  @BuiltValueEnumConst(wireName: r'CHANGED_AUTHORITY')
  static const SyncIntentStatusViewStatusEnum CHANGED_AUTHORITY =
      _$syncIntentStatusViewStatusEnum_CHANGED_AUTHORITY;

  static Serializer<SyncIntentStatusViewStatusEnum> get serializer =>
      _$syncIntentStatusViewStatusEnumSerializer;

  const SyncIntentStatusViewStatusEnum._(String name) : super(name);

  static BuiltSet<SyncIntentStatusViewStatusEnum> get values =>
      _$syncIntentStatusViewStatusEnumValues;
  static SyncIntentStatusViewStatusEnum valueOf(String name) =>
      _$syncIntentStatusViewStatusEnumValueOf(name);
}
