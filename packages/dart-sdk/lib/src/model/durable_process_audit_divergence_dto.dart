//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_audit_divergence_dto.g.dart';

/// DurableProcessAuditDivergenceDto
///
/// Properties:
/// * [kind]
/// * [sequence] - Sequence at which verification first fails
/// * [auditEventId]
@BuiltValue()
abstract class DurableProcessAuditDivergenceDto
    implements
        Built<
          DurableProcessAuditDivergenceDto,
          DurableProcessAuditDivergenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  DurableProcessAuditDivergenceDtoKindEnum get kind;
  // enum kindEnum {  ANCHOR_MISSING,  MISSING_SEQUENCE,  PREV_HASH_MISMATCH,  HASH_MISMATCH,  BROKEN_CORRECTION_LINK,  CHECKPOINT_MISMATCH,  SCOPE_MISMATCH,  };

  /// Sequence at which verification first fails
  @BuiltValueField(wireName: r'sequence')
  String get sequence;

  @BuiltValueField(wireName: r'audit_event_id')
  String? get auditEventId;

  DurableProcessAuditDivergenceDto._();

  factory DurableProcessAuditDivergenceDto([
    void updates(DurableProcessAuditDivergenceDtoBuilder b),
  ]) = _$DurableProcessAuditDivergenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAuditDivergenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAuditDivergenceDto> get serializer =>
      _$DurableProcessAuditDivergenceDtoSerializer();
}

class _$DurableProcessAuditDivergenceDtoSerializer
    implements PrimitiveSerializer<DurableProcessAuditDivergenceDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAuditDivergenceDto,
    _$DurableProcessAuditDivergenceDto,
  ];

  @override
  final String wireName = r'DurableProcessAuditDivergenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAuditDivergenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(DurableProcessAuditDivergenceDtoKindEnum),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(String),
    );
    yield r'audit_event_id';
    yield object.auditEventId == null
        ? null
        : serializers.serialize(
            object.auditEventId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAuditDivergenceDto object, {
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
    required DurableProcessAuditDivergenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAuditDivergenceDtoKindEnum,
                    ),
                  )
                  as DurableProcessAuditDivergenceDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sequence = valueDes;
          break;
        case r'audit_event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.auditEventId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAuditDivergenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAuditDivergenceDtoBuilder();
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

class DurableProcessAuditDivergenceDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ANCHOR_MISSING')
  static const DurableProcessAuditDivergenceDtoKindEnum ANCHOR_MISSING =
      _$durableProcessAuditDivergenceDtoKindEnum_ANCHOR_MISSING;
  @BuiltValueEnumConst(wireName: r'MISSING_SEQUENCE')
  static const DurableProcessAuditDivergenceDtoKindEnum MISSING_SEQUENCE =
      _$durableProcessAuditDivergenceDtoKindEnum_MISSING_SEQUENCE;
  @BuiltValueEnumConst(wireName: r'PREV_HASH_MISMATCH')
  static const DurableProcessAuditDivergenceDtoKindEnum PREV_HASH_MISMATCH =
      _$durableProcessAuditDivergenceDtoKindEnum_PREV_HASH_MISMATCH;
  @BuiltValueEnumConst(wireName: r'HASH_MISMATCH')
  static const DurableProcessAuditDivergenceDtoKindEnum HASH_MISMATCH =
      _$durableProcessAuditDivergenceDtoKindEnum_HASH_MISMATCH;
  @BuiltValueEnumConst(wireName: r'BROKEN_CORRECTION_LINK')
  static const DurableProcessAuditDivergenceDtoKindEnum BROKEN_CORRECTION_LINK =
      _$durableProcessAuditDivergenceDtoKindEnum_BROKEN_CORRECTION_LINK;
  @BuiltValueEnumConst(wireName: r'CHECKPOINT_MISMATCH')
  static const DurableProcessAuditDivergenceDtoKindEnum CHECKPOINT_MISMATCH =
      _$durableProcessAuditDivergenceDtoKindEnum_CHECKPOINT_MISMATCH;
  @BuiltValueEnumConst(wireName: r'SCOPE_MISMATCH')
  static const DurableProcessAuditDivergenceDtoKindEnum SCOPE_MISMATCH =
      _$durableProcessAuditDivergenceDtoKindEnum_SCOPE_MISMATCH;

  static Serializer<DurableProcessAuditDivergenceDtoKindEnum> get serializer =>
      _$durableProcessAuditDivergenceDtoKindEnumSerializer;

  const DurableProcessAuditDivergenceDtoKindEnum._(String name) : super(name);

  static BuiltSet<DurableProcessAuditDivergenceDtoKindEnum> get values =>
      _$durableProcessAuditDivergenceDtoKindEnumValues;
  static DurableProcessAuditDivergenceDtoKindEnum valueOf(String name) =>
      _$durableProcessAuditDivergenceDtoKindEnumValueOf(name);
}
