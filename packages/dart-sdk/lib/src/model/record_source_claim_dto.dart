//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_source_claim_dto.g.dart';

/// RecordSourceClaimDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [claimId]
/// * [sourceClass]
/// * [sourceTrace] - Where the claim came from.
/// * [requestedStatus]
/// * [matrixEvidenceRef]
@BuiltValue()
abstract class RecordSourceClaimDto
    implements Built<RecordSourceClaimDto, RecordSourceClaimDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'claim_id')
  String get claimId;

  @BuiltValueField(wireName: r'source_class')
  RecordSourceClaimDtoSourceClassEnum get sourceClass;
  // enum sourceClassEnum {  sketch,  candidate,  normative,  example,  };

  /// Where the claim came from.
  @BuiltValueField(wireName: r'source_trace')
  BuiltList<String> get sourceTrace;

  @BuiltValueField(wireName: r'requested_status')
  RecordSourceClaimDtoRequestedStatusEnum? get requestedStatus;
  // enum requestedStatusEnum {  implemented,  approved,  };

  @BuiltValueField(wireName: r'matrix_evidence_ref')
  String? get matrixEvidenceRef;

  RecordSourceClaimDto._();

  factory RecordSourceClaimDto([void updates(RecordSourceClaimDtoBuilder b)]) =
      _$RecordSourceClaimDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSourceClaimDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSourceClaimDto> get serializer =>
      _$RecordSourceClaimDtoSerializer();
}

class _$RecordSourceClaimDtoSerializer
    implements PrimitiveSerializer<RecordSourceClaimDto> {
  @override
  final Iterable<Type> types = const [
    RecordSourceClaimDto,
    _$RecordSourceClaimDto,
  ];

  @override
  final String wireName = r'RecordSourceClaimDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSourceClaimDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'claim_id';
    yield serializers.serialize(
      object.claimId,
      specifiedType: const FullType(String),
    );
    yield r'source_class';
    yield serializers.serialize(
      object.sourceClass,
      specifiedType: const FullType(RecordSourceClaimDtoSourceClassEnum),
    );
    yield r'source_trace';
    yield serializers.serialize(
      object.sourceTrace,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.requestedStatus != null) {
      yield r'requested_status';
      yield serializers.serialize(
        object.requestedStatus,
        specifiedType: const FullType(RecordSourceClaimDtoRequestedStatusEnum),
      );
    }
    if (object.matrixEvidenceRef != null) {
      yield r'matrix_evidence_ref';
      yield serializers.serialize(
        object.matrixEvidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSourceClaimDto object, {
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
    required RecordSourceClaimDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'claim_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.claimId = valueDes;
          break;
        case r'source_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordSourceClaimDtoSourceClassEnum,
                    ),
                  )
                  as RecordSourceClaimDtoSourceClassEnum;
          result.sourceClass = valueDes;
          break;
        case r'source_trace':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sourceTrace.replace(valueDes);
          break;
        case r'requested_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordSourceClaimDtoRequestedStatusEnum,
                    ),
                  )
                  as RecordSourceClaimDtoRequestedStatusEnum;
          result.requestedStatus = valueDes;
          break;
        case r'matrix_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.matrixEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSourceClaimDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSourceClaimDtoBuilder();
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

class RecordSourceClaimDtoSourceClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sketch')
  static const RecordSourceClaimDtoSourceClassEnum sketch =
      _$recordSourceClaimDtoSourceClassEnum_sketch;
  @BuiltValueEnumConst(wireName: r'candidate')
  static const RecordSourceClaimDtoSourceClassEnum candidate =
      _$recordSourceClaimDtoSourceClassEnum_candidate;
  @BuiltValueEnumConst(wireName: r'normative')
  static const RecordSourceClaimDtoSourceClassEnum normative =
      _$recordSourceClaimDtoSourceClassEnum_normative;
  @BuiltValueEnumConst(wireName: r'example')
  static const RecordSourceClaimDtoSourceClassEnum example =
      _$recordSourceClaimDtoSourceClassEnum_example;

  static Serializer<RecordSourceClaimDtoSourceClassEnum> get serializer =>
      _$recordSourceClaimDtoSourceClassEnumSerializer;

  const RecordSourceClaimDtoSourceClassEnum._(String name) : super(name);

  static BuiltSet<RecordSourceClaimDtoSourceClassEnum> get values =>
      _$recordSourceClaimDtoSourceClassEnumValues;
  static RecordSourceClaimDtoSourceClassEnum valueOf(String name) =>
      _$recordSourceClaimDtoSourceClassEnumValueOf(name);
}

class RecordSourceClaimDtoRequestedStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'implemented')
  static const RecordSourceClaimDtoRequestedStatusEnum implemented =
      _$recordSourceClaimDtoRequestedStatusEnum_implemented;
  @BuiltValueEnumConst(wireName: r'approved')
  static const RecordSourceClaimDtoRequestedStatusEnum approved =
      _$recordSourceClaimDtoRequestedStatusEnum_approved;

  static Serializer<RecordSourceClaimDtoRequestedStatusEnum> get serializer =>
      _$recordSourceClaimDtoRequestedStatusEnumSerializer;

  const RecordSourceClaimDtoRequestedStatusEnum._(String name) : super(name);

  static BuiltSet<RecordSourceClaimDtoRequestedStatusEnum> get values =>
      _$recordSourceClaimDtoRequestedStatusEnumValues;
  static RecordSourceClaimDtoRequestedStatusEnum valueOf(String name) =>
      _$recordSourceClaimDtoRequestedStatusEnumValueOf(name);
}
