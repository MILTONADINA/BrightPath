//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_ticket_escalation_class.dart';
import 'package:brightpath_api/src/model/ict_ticket_status.dart';
import 'package:brightpath_api/src/model/ict_resolution_evidence_class.dart';
import 'package:brightpath_api/src/model/ict_ticket_category.dart';
import 'package:brightpath_api/src/model/ict_ticket_priority.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_ticket_dto.g.dart';

/// IctSupportTicketDto
///
/// Properties:
/// * [id]
/// * [organizationId] - Leaf school (ADR-006)
/// * [title]
/// * [description]
/// * [category]
/// * [priority]
/// * [status]
/// * [requestedBy]
/// * [assignedTo]
/// * [resolutionNote]
/// * [resolutionEvidenceClass]
/// * [resolutionOutcome] - Human wording of the evidence class
/// * [escalationClass] - Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
/// * [version]
/// * [resolvedAt]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class IctSupportTicketDto
    implements Built<IctSupportTicketDto, IctSupportTicketDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'category')
  IctTicketCategory get category;
  // enum categoryEnum {  hardware,  software,  network,  email,  security,  account,  other,  };

  @BuiltValueField(wireName: r'priority')
  IctTicketPriority get priority;
  // enum priorityEnum {  low,  normal,  high,  critical,  };

  @BuiltValueField(wireName: r'status')
  IctTicketStatus get status;
  // enum statusEnum {  open,  in_progress,  resolved,  closed,  };

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'assigned_to')
  String? get assignedTo;

  @BuiltValueField(wireName: r'resolution_note')
  String? get resolutionNote;

  @BuiltValueField(wireName: r'resolution_evidence_class')
  IctResolutionEvidenceClass? get resolutionEvidenceClass;
  // enum resolutionEvidenceClassEnum {  RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED,  EVIDENCE_REFERENCED,  };

  /// Human wording of the evidence class
  @BuiltValueField(wireName: r'resolution_outcome')
  String? get resolutionOutcome;

  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueField(wireName: r'escalation_class')
  IctTicketEscalationClass get escalationClass;
  // enum escalationClassEnum {  NONE,  IDENTITY_RECOVERY_REQUEST,  IMPERSONATION_REQUEST,  PRODUCTION_ACCESS_REQUEST,  SECRET_REQUEST,  };

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime? get resolvedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  IctSupportTicketDto._();

  factory IctSupportTicketDto([void updates(IctSupportTicketDtoBuilder b)]) =
      _$IctSupportTicketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportTicketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportTicketDto> get serializer =>
      _$IctSupportTicketDtoSerializer();
}

class _$IctSupportTicketDtoSerializer
    implements PrimitiveSerializer<IctSupportTicketDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportTicketDto,
    _$IctSupportTicketDto,
  ];

  @override
  final String wireName = r'IctSupportTicketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportTicketDto object, {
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
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(IctTicketCategory),
    );
    yield r'priority';
    yield serializers.serialize(
      object.priority,
      specifiedType: const FullType(IctTicketPriority),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(IctTicketStatus),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'assigned_to';
    yield object.assignedTo == null
        ? null
        : serializers.serialize(
            object.assignedTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'resolution_note';
    yield object.resolutionNote == null
        ? null
        : serializers.serialize(
            object.resolutionNote,
            specifiedType: const FullType.nullable(String),
          );
    yield r'resolution_evidence_class';
    yield object.resolutionEvidenceClass == null
        ? null
        : serializers.serialize(
            object.resolutionEvidenceClass,
            specifiedType: const FullType.nullable(IctResolutionEvidenceClass),
          );
    yield r'resolution_outcome';
    yield object.resolutionOutcome == null
        ? null
        : serializers.serialize(
            object.resolutionOutcome,
            specifiedType: const FullType.nullable(String),
          );
    yield r'escalation_class';
    yield serializers.serialize(
      object.escalationClass,
      specifiedType: const FullType(IctTicketEscalationClass),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'resolved_at';
    yield object.resolvedAt == null
        ? null
        : serializers.serialize(
            object.resolvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportTicketDto object, {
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
    required IctSupportTicketDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketCategory),
                  )
                  as IctTicketCategory;
          result.category = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketPriority),
                  )
                  as IctTicketPriority;
          result.priority = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketStatus),
                  )
                  as IctTicketStatus;
          result.status = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'assigned_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.assignedTo = valueDes;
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
        case r'resolution_evidence_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IctResolutionEvidenceClass,
                    ),
                  )
                  as IctResolutionEvidenceClass?;
          if (valueDes == null) continue;
          result.resolutionEvidenceClass = valueDes;
          break;
        case r'resolution_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resolutionOutcome = valueDes;
          break;
        case r'escalation_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketEscalationClass),
                  )
                  as IctTicketEscalationClass;
          result.escalationClass = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  IctSupportTicketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportTicketDtoBuilder();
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
