//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_return_discrepancy_view.g.dart';

/// BoardingReturnDiscrepancyView
///
/// Properties:
/// * [id]
/// * [exeatId]
/// * [kind]
/// * [observedAt]
/// * [createdAt]
/// * [status]
/// * [tenantId]
/// * [organizationId]
/// * [intentId]
/// * [recordedBy]
/// * [resolutionNote]
/// * [resolvedBy]
/// * [resolvedAt]
@BuiltValue()
abstract class BoardingReturnDiscrepancyView
    implements
        Built<
          BoardingReturnDiscrepancyView,
          BoardingReturnDiscrepancyViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'exeat_id')
  String get exeatId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'resolution_note')
  String? get resolutionNote;

  @BuiltValueField(wireName: r'resolved_by')
  String? get resolvedBy;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime? get resolvedAt;

  BoardingReturnDiscrepancyView._();

  factory BoardingReturnDiscrepancyView([
    void updates(BoardingReturnDiscrepancyViewBuilder b),
  ]) = _$BoardingReturnDiscrepancyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReturnDiscrepancyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReturnDiscrepancyView> get serializer =>
      _$BoardingReturnDiscrepancyViewSerializer();
}

class _$BoardingReturnDiscrepancyViewSerializer
    implements PrimitiveSerializer<BoardingReturnDiscrepancyView> {
  @override
  final Iterable<Type> types = const [
    BoardingReturnDiscrepancyView,
    _$BoardingReturnDiscrepancyView,
  ];

  @override
  final String wireName = r'BoardingReturnDiscrepancyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReturnDiscrepancyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'exeat_id';
    yield serializers.serialize(
      object.exeatId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield object.intentId == null
        ? null
        : serializers.serialize(
            object.intentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'resolution_note';
    yield object.resolutionNote == null
        ? null
        : serializers.serialize(
            object.resolutionNote,
            specifiedType: const FullType.nullable(String),
          );
    yield r'resolved_by';
    yield object.resolvedBy == null
        ? null
        : serializers.serialize(
            object.resolvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'resolved_at';
    yield object.resolvedAt == null
        ? null
        : serializers.serialize(
            object.resolvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReturnDiscrepancyView object, {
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
    required BoardingReturnDiscrepancyViewBuilder result,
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
        case r'exeat_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exeatId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.intentId = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'resolution_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resolutionNote = valueDes;
          break;
        case r'resolved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resolvedBy = valueDes;
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.resolvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReturnDiscrepancyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReturnDiscrepancyViewBuilder();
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
