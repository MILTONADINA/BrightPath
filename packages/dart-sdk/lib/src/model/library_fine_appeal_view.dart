//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_appeal_view.g.dart';

/// LibraryFineAppealView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [fineId]
/// * [filedBy]
/// * [filedOn] - Date-only column, sent at midnight UTC
/// * [timely]
/// * [reason]
/// * [disputedAmount] - Decimal(10,2) sent as a decimal string, never a JSON number
/// * [status]
/// * [decidedBy]
/// * [decidedOn] - Date-only column, sent at midnight UTC
/// * [decisionReason]
/// * [createdAt]
@BuiltValue()
abstract class LibraryFineAppealView
    implements Built<LibraryFineAppealView, LibraryFineAppealViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'fine_id')
  String get fineId;

  @BuiltValueField(wireName: r'filed_by')
  String get filedBy;

  /// Date-only column, sent at midnight UTC
  @BuiltValueField(wireName: r'filed_on')
  DateTime get filedOn;

  @BuiltValueField(wireName: r'timely')
  bool get timely;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Decimal(10,2) sent as a decimal string, never a JSON number
  @BuiltValueField(wireName: r'disputed_amount')
  String get disputedAmount;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  /// Date-only column, sent at midnight UTC
  @BuiltValueField(wireName: r'decided_on')
  DateTime? get decidedOn;

  @BuiltValueField(wireName: r'decision_reason')
  String? get decisionReason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryFineAppealView._();

  factory LibraryFineAppealView([
    void updates(LibraryFineAppealViewBuilder b),
  ]) = _$LibraryFineAppealView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineAppealViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineAppealView> get serializer =>
      _$LibraryFineAppealViewSerializer();
}

class _$LibraryFineAppealViewSerializer
    implements PrimitiveSerializer<LibraryFineAppealView> {
  @override
  final Iterable<Type> types = const [
    LibraryFineAppealView,
    _$LibraryFineAppealView,
  ];

  @override
  final String wireName = r'LibraryFineAppealView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineAppealView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'fine_id';
    yield serializers.serialize(
      object.fineId,
      specifiedType: const FullType(String),
    );
    yield r'filed_by';
    yield serializers.serialize(
      object.filedBy,
      specifiedType: const FullType(String),
    );
    yield r'filed_on';
    yield serializers.serialize(
      object.filedOn,
      specifiedType: const FullType(DateTime),
    );
    yield r'timely';
    yield serializers.serialize(
      object.timely,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'disputed_amount';
    yield serializers.serialize(
      object.disputedAmount,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'decided_by';
    yield object.decidedBy == null
        ? null
        : serializers.serialize(
            object.decidedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_on';
    yield object.decidedOn == null
        ? null
        : serializers.serialize(
            object.decidedOn,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'decision_reason';
    yield object.decisionReason == null
        ? null
        : serializers.serialize(
            object.decisionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineAppealView object, {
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
    required LibraryFineAppealViewBuilder result,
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
        case r'fine_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fineId = valueDes;
          break;
        case r'filed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.filedBy = valueDes;
          break;
        case r'filed_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.filedOn = valueDes;
          break;
        case r'timely':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.timely = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'disputed_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disputedAmount = valueDes;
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
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedOn = valueDes;
          break;
        case r'decision_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionReason = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineAppealView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineAppealViewBuilder();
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
