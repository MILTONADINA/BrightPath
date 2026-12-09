//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_support_cue_dto.g.dart';

/// GenerateSupportCueDto
///
/// Properties:
/// * [intentId] - Idempotency key for this generation
@BuiltValue()
abstract class GenerateSupportCueDto
    implements Built<GenerateSupportCueDto, GenerateSupportCueDtoBuilder> {
  /// Idempotency key for this generation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  GenerateSupportCueDto._();

  factory GenerateSupportCueDto([
    void updates(GenerateSupportCueDtoBuilder b),
  ]) = _$GenerateSupportCueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateSupportCueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateSupportCueDto> get serializer =>
      _$GenerateSupportCueDtoSerializer();
}

class _$GenerateSupportCueDtoSerializer
    implements PrimitiveSerializer<GenerateSupportCueDto> {
  @override
  final Iterable<Type> types = const [
    GenerateSupportCueDto,
    _$GenerateSupportCueDto,
  ];

  @override
  final String wireName = r'GenerateSupportCueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateSupportCueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateSupportCueDto object, {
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
    required GenerateSupportCueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GenerateSupportCueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateSupportCueDtoBuilder();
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
