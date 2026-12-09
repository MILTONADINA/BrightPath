//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/durable_process_audit_divergence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_audit_integrity_result_dto.g.dart';

/// DurableProcessAuditIntegrityResultDto
///
/// Properties:
/// * [verified]
/// * [tenantId]
/// * [fromSequence]
/// * [toSequence]
/// * [factsChecked]
/// * [headHash] - Hash of the last verified fact; null when verification failed
/// * [firstDivergence]
@BuiltValue()
abstract class DurableProcessAuditIntegrityResultDto
    implements
        Built<
          DurableProcessAuditIntegrityResultDto,
          DurableProcessAuditIntegrityResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'verified')
  bool get verified;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'from_sequence')
  String get fromSequence;

  @BuiltValueField(wireName: r'to_sequence')
  String get toSequence;

  @BuiltValueField(wireName: r'facts_checked')
  int get factsChecked;

  /// Hash of the last verified fact; null when verification failed
  @BuiltValueField(wireName: r'head_hash')
  String? get headHash;

  @BuiltValueField(wireName: r'first_divergence')
  DurableProcessAuditDivergenceDto? get firstDivergence;

  DurableProcessAuditIntegrityResultDto._();

  factory DurableProcessAuditIntegrityResultDto([
    void updates(DurableProcessAuditIntegrityResultDtoBuilder b),
  ]) = _$DurableProcessAuditIntegrityResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAuditIntegrityResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAuditIntegrityResultDto> get serializer =>
      _$DurableProcessAuditIntegrityResultDtoSerializer();
}

class _$DurableProcessAuditIntegrityResultDtoSerializer
    implements PrimitiveSerializer<DurableProcessAuditIntegrityResultDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAuditIntegrityResultDto,
    _$DurableProcessAuditIntegrityResultDto,
  ];

  @override
  final String wireName = r'DurableProcessAuditIntegrityResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAuditIntegrityResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'from_sequence';
    yield serializers.serialize(
      object.fromSequence,
      specifiedType: const FullType(String),
    );
    yield r'to_sequence';
    yield serializers.serialize(
      object.toSequence,
      specifiedType: const FullType(String),
    );
    yield r'facts_checked';
    yield serializers.serialize(
      object.factsChecked,
      specifiedType: const FullType(int),
    );
    yield r'head_hash';
    yield object.headHash == null
        ? null
        : serializers.serialize(
            object.headHash,
            specifiedType: const FullType.nullable(String),
          );
    if (object.firstDivergence != null) {
      yield r'first_divergence';
      yield serializers.serialize(
        object.firstDivergence,
        specifiedType: const FullType(DurableProcessAuditDivergenceDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAuditIntegrityResultDto object, {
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
    required DurableProcessAuditIntegrityResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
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
        case r'from_sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromSequence = valueDes;
          break;
        case r'to_sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toSequence = valueDes;
          break;
        case r'facts_checked':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.factsChecked = valueDes;
          break;
        case r'head_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.headHash = valueDes;
          break;
        case r'first_divergence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAuditDivergenceDto,
                    ),
                  )
                  as DurableProcessAuditDivergenceDto;
          result.firstDivergence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAuditIntegrityResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAuditIntegrityResultDtoBuilder();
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
