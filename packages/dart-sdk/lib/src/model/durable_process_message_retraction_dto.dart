//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_message_retraction_dto.g.dart';

/// DurableProcessMessageRetractionDto
///
/// Properties:
/// * [messageId]
/// * [retracted]
/// * [version]
/// * [evidencePreserved] - Prior versions are retained as evidence
/// * [evidenceHeld] - An active safeguarding/legal hold covers this message
/// * [providerCancellation] - Provider sends are never cancelled or reported as cancelled
/// * [replayed]
@BuiltValue()
abstract class DurableProcessMessageRetractionDto
    implements
        Built<
          DurableProcessMessageRetractionDto,
          DurableProcessMessageRetractionDtoBuilder
        > {
  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'retracted')
  bool get retracted;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Prior versions are retained as evidence
  @BuiltValueField(wireName: r'evidence_preserved')
  bool get evidencePreserved;

  /// An active safeguarding/legal hold covers this message
  @BuiltValueField(wireName: r'evidence_held')
  bool get evidenceHeld;

  /// Provider sends are never cancelled or reported as cancelled
  @BuiltValueField(wireName: r'provider_cancellation')
  DurableProcessMessageRetractionDtoProviderCancellationEnum
  get providerCancellation;
  // enum providerCancellationEnum {  NOT_ATTEMPTED,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  DurableProcessMessageRetractionDto._();

  factory DurableProcessMessageRetractionDto([
    void updates(DurableProcessMessageRetractionDtoBuilder b),
  ]) = _$DurableProcessMessageRetractionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessMessageRetractionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessMessageRetractionDto> get serializer =>
      _$DurableProcessMessageRetractionDtoSerializer();
}

class _$DurableProcessMessageRetractionDtoSerializer
    implements PrimitiveSerializer<DurableProcessMessageRetractionDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessMessageRetractionDto,
    _$DurableProcessMessageRetractionDto,
  ];

  @override
  final String wireName = r'DurableProcessMessageRetractionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessMessageRetractionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'retracted';
    yield serializers.serialize(
      object.retracted,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'evidence_preserved';
    yield serializers.serialize(
      object.evidencePreserved,
      specifiedType: const FullType(bool),
    );
    yield r'evidence_held';
    yield serializers.serialize(
      object.evidenceHeld,
      specifiedType: const FullType(bool),
    );
    yield r'provider_cancellation';
    yield serializers.serialize(
      object.providerCancellation,
      specifiedType: const FullType(
        DurableProcessMessageRetractionDtoProviderCancellationEnum,
      ),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessMessageRetractionDto object, {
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
    required DurableProcessMessageRetractionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageId = valueDes;
          break;
        case r'retracted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retracted = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'evidence_preserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evidencePreserved = valueDes;
          break;
        case r'evidence_held':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evidenceHeld = valueDes;
          break;
        case r'provider_cancellation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessMessageRetractionDtoProviderCancellationEnum,
                    ),
                  )
                  as DurableProcessMessageRetractionDtoProviderCancellationEnum;
          result.providerCancellation = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessMessageRetractionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessMessageRetractionDtoBuilder();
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

class DurableProcessMessageRetractionDtoProviderCancellationEnum
    extends EnumClass {
  /// Provider sends are never cancelled or reported as cancelled
  @BuiltValueEnumConst(wireName: r'NOT_ATTEMPTED')
  static const DurableProcessMessageRetractionDtoProviderCancellationEnum
  NOT_ATTEMPTED =
      _$durableProcessMessageRetractionDtoProviderCancellationEnum_NOT_ATTEMPTED;

  static Serializer<DurableProcessMessageRetractionDtoProviderCancellationEnum>
  get serializer =>
      _$durableProcessMessageRetractionDtoProviderCancellationEnumSerializer;

  const DurableProcessMessageRetractionDtoProviderCancellationEnum._(
    String name,
  ) : super(name);

  static BuiltSet<DurableProcessMessageRetractionDtoProviderCancellationEnum>
  get values =>
      _$durableProcessMessageRetractionDtoProviderCancellationEnumValues;
  static DurableProcessMessageRetractionDtoProviderCancellationEnum valueOf(
    String name,
  ) =>
      _$durableProcessMessageRetractionDtoProviderCancellationEnumValueOf(name);
}
