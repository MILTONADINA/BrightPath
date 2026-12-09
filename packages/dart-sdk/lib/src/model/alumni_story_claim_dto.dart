//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_claim_dto.g.dart';

/// AlumniStoryClaimDto
///
/// Properties:
/// * [intentId]
/// * [evidenceRef] - Opaque reference to the verification evidence
@BuiltValue()
abstract class AlumniStoryClaimDto
    implements Built<AlumniStoryClaimDto, AlumniStoryClaimDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Opaque reference to the verification evidence
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  AlumniStoryClaimDto._();

  factory AlumniStoryClaimDto([void updates(AlumniStoryClaimDtoBuilder b)]) =
      _$AlumniStoryClaimDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryClaimDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryClaimDto> get serializer =>
      _$AlumniStoryClaimDtoSerializer();
}

class _$AlumniStoryClaimDtoSerializer
    implements PrimitiveSerializer<AlumniStoryClaimDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryClaimDto,
    _$AlumniStoryClaimDto,
  ];

  @override
  final String wireName = r'AlumniStoryClaimDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryClaimDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryClaimDto object, {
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
    required AlumniStoryClaimDtoBuilder result,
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
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryClaimDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryClaimDtoBuilder();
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
