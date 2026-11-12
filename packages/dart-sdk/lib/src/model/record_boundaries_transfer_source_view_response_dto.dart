//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_transfer_source_view_response_dto.g.dart';

/// RecordBoundariesTransferSourceViewResponseDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [sourceOrganizationId]
/// * [destinationOrganizationId]
/// * [effectiveDate]
/// * [state]
/// * [sourceDecision]
/// * [destinationDecision]
/// * [requestedBy]
/// * [sourceDecidedBy]
/// * [sourceDecidedAt]
/// * [sourceReason]
/// * [destinationDecidedAt]
/// * [createdAt]
@BuiltValue()
abstract class RecordBoundariesTransferSourceViewResponseDto
    implements
        Built<
          RecordBoundariesTransferSourceViewResponseDto,
          RecordBoundariesTransferSourceViewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'source_organization_id')
  String get sourceOrganizationId;

  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  @BuiltValueField(wireName: r'effective_date')
  String get effectiveDate;

  @BuiltValueField(wireName: r'state')
  RecordBoundariesTransferSourceViewResponseDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  destination_accepted,  destination_refused,  };

  @BuiltValueField(wireName: r'source_decision')
  RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum?
  get sourceDecision;
  // enum sourceDecisionEnum {  approve,  refuse,  };

  @BuiltValueField(wireName: r'destination_decision')
  RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum?
  get destinationDecision;
  // enum destinationDecisionEnum {  accept,  refuse,  };

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'source_decided_by')
  String? get sourceDecidedBy;

  @BuiltValueField(wireName: r'source_decided_at')
  DateTime? get sourceDecidedAt;

  @BuiltValueField(wireName: r'source_reason')
  String? get sourceReason;

  @BuiltValueField(wireName: r'destination_decided_at')
  DateTime? get destinationDecidedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  RecordBoundariesTransferSourceViewResponseDto._();

  factory RecordBoundariesTransferSourceViewResponseDto([
    void updates(RecordBoundariesTransferSourceViewResponseDtoBuilder b),
  ]) = _$RecordBoundariesTransferSourceViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesTransferSourceViewResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesTransferSourceViewResponseDto>
  get serializer => _$RecordBoundariesTransferSourceViewResponseDtoSerializer();
}

class _$RecordBoundariesTransferSourceViewResponseDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesTransferSourceViewResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesTransferSourceViewResponseDto,
    _$RecordBoundariesTransferSourceViewResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundariesTransferSourceViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesTransferSourceViewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'source_organization_id';
    yield serializers.serialize(
      object.sourceOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        RecordBoundariesTransferSourceViewResponseDtoStateEnum,
      ),
    );
    yield r'source_decision';
    yield object.sourceDecision == null
        ? null
        : serializers.serialize(
            object.sourceDecision,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum,
            ),
          );
    yield r'destination_decision';
    yield object.destinationDecision == null
        ? null
        : serializers.serialize(
            object.destinationDecision,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum,
            ),
          );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    if (object.sourceDecidedBy != null) {
      yield r'source_decided_by';
      yield serializers.serialize(
        object.sourceDecidedBy,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.sourceDecidedAt != null) {
      yield r'source_decided_at';
      yield serializers.serialize(
        object.sourceDecidedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.sourceReason != null) {
      yield r'source_reason';
      yield serializers.serialize(
        object.sourceReason,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.destinationDecidedAt != null) {
      yield r'destination_decided_at';
      yield serializers.serialize(
        object.destinationDecidedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesTransferSourceViewResponseDto object, {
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
    required RecordBoundariesTransferSourceViewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'source_organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceOrganizationId = valueDes;
          break;
        case r'destination_organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'effective_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveDate = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              RecordBoundariesTransferSourceViewResponseDtoStateEnum,
            ),
          ) as RecordBoundariesTransferSourceViewResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'source_decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum,
            ),
          ) as RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum?;
          if (valueDes == null) continue;
          result.sourceDecision = valueDes;
          break;
        case r'destination_decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum,
            ),
          ) as RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum?;
          if (valueDes == null) continue;
          result.destinationDecision = valueDes;
          break;
        case r'requested_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestedBy = valueDes;
          break;
        case r'source_decided_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.sourceDecidedBy = valueDes;
          break;
        case r'source_decided_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.sourceDecidedAt = valueDes;
          break;
        case r'source_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.sourceReason = valueDes;
          break;
        case r'destination_decided_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.destinationDecidedAt = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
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
  RecordBoundariesTransferSourceViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesTransferSourceViewResponseDtoBuilder();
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

class RecordBoundariesTransferSourceViewResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const RecordBoundariesTransferSourceViewResponseDtoStateEnum
  requested =
      _$recordBoundariesTransferSourceViewResponseDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const RecordBoundariesTransferSourceViewResponseDtoStateEnum
  sourceApproved =
      _$recordBoundariesTransferSourceViewResponseDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const RecordBoundariesTransferSourceViewResponseDtoStateEnum
  sourceRefused =
      _$recordBoundariesTransferSourceViewResponseDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const RecordBoundariesTransferSourceViewResponseDtoStateEnum
  destinationAccepted =
      _$recordBoundariesTransferSourceViewResponseDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_refused')
  static const RecordBoundariesTransferSourceViewResponseDtoStateEnum
  destinationRefused =
      _$recordBoundariesTransferSourceViewResponseDtoStateEnum_destinationRefused;

  static Serializer<RecordBoundariesTransferSourceViewResponseDtoStateEnum>
  get serializer =>
      _$recordBoundariesTransferSourceViewResponseDtoStateEnumSerializer;

  const RecordBoundariesTransferSourceViewResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesTransferSourceViewResponseDtoStateEnum>
  get values => _$recordBoundariesTransferSourceViewResponseDtoStateEnumValues;
  static RecordBoundariesTransferSourceViewResponseDtoStateEnum valueOf(
    String name,
  ) => _$recordBoundariesTransferSourceViewResponseDtoStateEnumValueOf(name);
}

class RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
  approve =
      _$recordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
  refuse =
      _$recordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum_refuse;

  static Serializer<
    RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
  >
  get serializer =>
      _$recordBoundariesTransferSourceViewResponseDtoSourceDecisionEnumSerializer;

  const RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
  >
  get values =>
      _$recordBoundariesTransferSourceViewResponseDtoSourceDecisionEnumValues;
  static RecordBoundariesTransferSourceViewResponseDtoSourceDecisionEnum
  valueOf(String name) =>
      _$recordBoundariesTransferSourceViewResponseDtoSourceDecisionEnumValueOf(
        name,
      );
}

class RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accept')
  static const RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
  accept =
      _$recordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum_accept;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
  refuse =
      _$recordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum_refuse;

  static Serializer<
    RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
  >
  get serializer =>
      _$recordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnumSerializer;

  const RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
  >
  get values =>
      _$recordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnumValues;
  static RecordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnum
  valueOf(String name) =>
      _$recordBoundariesTransferSourceViewResponseDtoDestinationDecisionEnumValueOf(
        name,
      );
}
