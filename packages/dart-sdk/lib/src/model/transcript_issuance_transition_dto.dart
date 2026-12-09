//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuance_transition_dto.g.dart';

/// TranscriptIssuanceTransitionDto
///
/// Properties:
/// * [state]
/// * [at]
@BuiltValue()
abstract class TranscriptIssuanceTransitionDto
    implements
        Built<
          TranscriptIssuanceTransitionDto,
          TranscriptIssuanceTransitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  TranscriptIssuanceTransitionDtoStateEnum get state;
  // enum stateEnum {  requested,  source_frozen,  generating,  verified,  issued,  };

  @BuiltValueField(wireName: r'at')
  DateTime get at;

  TranscriptIssuanceTransitionDto._();

  factory TranscriptIssuanceTransitionDto([
    void updates(TranscriptIssuanceTransitionDtoBuilder b),
  ]) = _$TranscriptIssuanceTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuanceTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuanceTransitionDto> get serializer =>
      _$TranscriptIssuanceTransitionDtoSerializer();
}

class _$TranscriptIssuanceTransitionDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuanceTransitionDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuanceTransitionDto,
    _$TranscriptIssuanceTransitionDto,
  ];

  @override
  final String wireName = r'TranscriptIssuanceTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuanceTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TranscriptIssuanceTransitionDtoStateEnum),
    );
    yield r'at';
    yield serializers.serialize(
      object.at,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuanceTransitionDto object, {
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
    required TranscriptIssuanceTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptIssuanceTransitionDtoStateEnum,
                    ),
                  )
                  as TranscriptIssuanceTransitionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.at = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuanceTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuanceTransitionDtoBuilder();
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

class TranscriptIssuanceTransitionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const TranscriptIssuanceTransitionDtoStateEnum requested =
      _$transcriptIssuanceTransitionDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_frozen')
  static const TranscriptIssuanceTransitionDtoStateEnum sourceFrozen =
      _$transcriptIssuanceTransitionDtoStateEnum_sourceFrozen;
  @BuiltValueEnumConst(wireName: r'generating')
  static const TranscriptIssuanceTransitionDtoStateEnum generating =
      _$transcriptIssuanceTransitionDtoStateEnum_generating;
  @BuiltValueEnumConst(wireName: r'verified')
  static const TranscriptIssuanceTransitionDtoStateEnum verified =
      _$transcriptIssuanceTransitionDtoStateEnum_verified;
  @BuiltValueEnumConst(wireName: r'issued')
  static const TranscriptIssuanceTransitionDtoStateEnum issued =
      _$transcriptIssuanceTransitionDtoStateEnum_issued;

  static Serializer<TranscriptIssuanceTransitionDtoStateEnum> get serializer =>
      _$transcriptIssuanceTransitionDtoStateEnumSerializer;

  const TranscriptIssuanceTransitionDtoStateEnum._(String name) : super(name);

  static BuiltSet<TranscriptIssuanceTransitionDtoStateEnum> get values =>
      _$transcriptIssuanceTransitionDtoStateEnumValues;
  static TranscriptIssuanceTransitionDtoStateEnum valueOf(String name) =>
      _$transcriptIssuanceTransitionDtoStateEnumValueOf(name);
}
