//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_transfer_destination_view_response_dto.g.dart';

/// RecordBoundariesTransferDestinationViewResponseDto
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
/// * [destinationDecidedBy]
/// * [destinationDecidedAt]
/// * [destinationReason]
@BuiltValue()
abstract class RecordBoundariesTransferDestinationViewResponseDto
    implements
        Built<
          RecordBoundariesTransferDestinationViewResponseDto,
          RecordBoundariesTransferDestinationViewResponseDtoBuilder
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
  RecordBoundariesTransferDestinationViewResponseDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  destination_accepted,  destination_refused,  };

  @BuiltValueField(wireName: r'source_decision')
  RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum?
  get sourceDecision;
  // enum sourceDecisionEnum {  approve,  refuse,  };

  @BuiltValueField(wireName: r'destination_decision')
  RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum?
  get destinationDecision;
  // enum destinationDecisionEnum {  accept,  refuse,  };

  @BuiltValueField(wireName: r'destination_decided_by')
  String? get destinationDecidedBy;

  @BuiltValueField(wireName: r'destination_decided_at')
  DateTime? get destinationDecidedAt;

  @BuiltValueField(wireName: r'destination_reason')
  String? get destinationReason;

  RecordBoundariesTransferDestinationViewResponseDto._();

  factory RecordBoundariesTransferDestinationViewResponseDto([
    void updates(RecordBoundariesTransferDestinationViewResponseDtoBuilder b),
  ]) = _$RecordBoundariesTransferDestinationViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesTransferDestinationViewResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesTransferDestinationViewResponseDto>
  get serializer =>
      _$RecordBoundariesTransferDestinationViewResponseDtoSerializer();
}

class _$RecordBoundariesTransferDestinationViewResponseDtoSerializer
    implements
        PrimitiveSerializer<
          RecordBoundariesTransferDestinationViewResponseDto
        > {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesTransferDestinationViewResponseDto,
    _$RecordBoundariesTransferDestinationViewResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundariesTransferDestinationViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesTransferDestinationViewResponseDto object, {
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
        RecordBoundariesTransferDestinationViewResponseDtoStateEnum,
      ),
    );
    yield r'source_decision';
    yield object.sourceDecision == null
        ? null
        : serializers.serialize(
            object.sourceDecision,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum,
            ),
          );
    yield r'destination_decision';
    yield object.destinationDecision == null
        ? null
        : serializers.serialize(
            object.destinationDecision,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum,
            ),
          );
    if (object.destinationDecidedBy != null) {
      yield r'destination_decided_by';
      yield serializers.serialize(
        object.destinationDecidedBy,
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
    if (object.destinationReason != null) {
      yield r'destination_reason';
      yield serializers.serialize(
        object.destinationReason,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesTransferDestinationViewResponseDto object, {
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
    required RecordBoundariesTransferDestinationViewResponseDtoBuilder result,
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
              RecordBoundariesTransferDestinationViewResponseDtoStateEnum,
            ),
          ) as RecordBoundariesTransferDestinationViewResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'source_decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum,
            ),
          ) as RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum?;
          if (valueDes == null) continue;
          result.sourceDecision = valueDes;
          break;
        case r'destination_decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum,
            ),
          ) as RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum?;
          if (valueDes == null) continue;
          result.destinationDecision = valueDes;
          break;
        case r'destination_decided_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.destinationDecidedBy = valueDes;
          break;
        case r'destination_decided_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.destinationDecidedAt = valueDes;
          break;
        case r'destination_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.destinationReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesTransferDestinationViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesTransferDestinationViewResponseDtoBuilder();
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

class RecordBoundariesTransferDestinationViewResponseDtoStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const RecordBoundariesTransferDestinationViewResponseDtoStateEnum
  requested =
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const RecordBoundariesTransferDestinationViewResponseDtoStateEnum
  sourceApproved =
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const RecordBoundariesTransferDestinationViewResponseDtoStateEnum
  sourceRefused =
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const RecordBoundariesTransferDestinationViewResponseDtoStateEnum
  destinationAccepted =
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_refused')
  static const RecordBoundariesTransferDestinationViewResponseDtoStateEnum
  destinationRefused =
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnum_destinationRefused;

  static Serializer<RecordBoundariesTransferDestinationViewResponseDtoStateEnum>
  get serializer =>
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnumSerializer;

  const RecordBoundariesTransferDestinationViewResponseDtoStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesTransferDestinationViewResponseDtoStateEnum>
  get values =>
      _$recordBoundariesTransferDestinationViewResponseDtoStateEnumValues;
  static RecordBoundariesTransferDestinationViewResponseDtoStateEnum valueOf(
    String name,
  ) => _$recordBoundariesTransferDestinationViewResponseDtoStateEnumValueOf(
    name,
  );
}

class RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
  approve =
      _$recordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
  refuse =
      _$recordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum_refuse;

  static Serializer<
    RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
  >
  get serializer =>
      _$recordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnumSerializer;

  const RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
  >
  get values =>
      _$recordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnumValues;
  static RecordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnum
  valueOf(String name) =>
      _$recordBoundariesTransferDestinationViewResponseDtoSourceDecisionEnumValueOf(
        name,
      );
}

class RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accept')
  static const RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
  accept =
      _$recordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum_accept;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
  refuse =
      _$recordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum_refuse;

  static Serializer<
    RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
  >
  get serializer =>
      _$recordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnumSerializer;

  const RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
  >
  get values =>
      _$recordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnumValues;
  static RecordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnum
  valueOf(String name) =>
      _$recordBoundariesTransferDestinationViewResponseDtoDestinationDecisionEnumValueOf(
        name,
      );
}
