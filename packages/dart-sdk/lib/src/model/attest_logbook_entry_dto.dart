//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attest_logbook_entry_dto.g.dart';

/// AttestLogbookEntryDto
///
/// Properties:
/// * [entryVersion] - The entry version the attester read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
/// * [intentId] - Client intent identity; a retry with the same value returns the stored attestation
/// * [signature] - Attestation component: the attester statement, recorded verbatim with the server digest
@BuiltValue()
abstract class AttestLogbookEntryDto
    implements Built<AttestLogbookEntryDto, AttestLogbookEntryDtoBuilder> {
  /// The entry version the attester read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  /// Client intent identity; a retry with the same value returns the stored attestation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Attestation component: the attester statement, recorded verbatim with the server digest
  @BuiltValueField(wireName: r'signature')
  String get signature;

  AttestLogbookEntryDto._();

  factory AttestLogbookEntryDto([
    void updates(AttestLogbookEntryDtoBuilder b),
  ]) = _$AttestLogbookEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttestLogbookEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttestLogbookEntryDto> get serializer =>
      _$AttestLogbookEntryDtoSerializer();
}

class _$AttestLogbookEntryDtoSerializer
    implements PrimitiveSerializer<AttestLogbookEntryDto> {
  @override
  final Iterable<Type> types = const [
    AttestLogbookEntryDto,
    _$AttestLogbookEntryDto,
  ];

  @override
  final String wireName = r'AttestLogbookEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttestLogbookEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttestLogbookEntryDto object, {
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
    required AttestLogbookEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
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
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttestLogbookEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttestLogbookEntryDtoBuilder();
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
