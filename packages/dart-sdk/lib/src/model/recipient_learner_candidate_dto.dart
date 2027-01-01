//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_learner_candidate_dto.g.dart';

/// RecipientLearnerCandidateDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [admissionNumber]
@BuiltValue()
abstract class RecipientLearnerCandidateDto
    implements
        Built<RecipientLearnerCandidateDto,
            RecipientLearnerCandidateDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  RecipientLearnerCandidateDto._();

  factory RecipientLearnerCandidateDto(
          [void updates(RecipientLearnerCandidateDtoBuilder b)]) =
      _$RecipientLearnerCandidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientLearnerCandidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientLearnerCandidateDto> get serializer =>
      _$RecipientLearnerCandidateDtoSerializer();
}

class _$RecipientLearnerCandidateDtoSerializer
    implements PrimitiveSerializer<RecipientLearnerCandidateDto> {
  @override
  final Iterable<Type> types = const [
    RecipientLearnerCandidateDto,
    _$RecipientLearnerCandidateDto
  ];

  @override
  final String wireName = r'RecipientLearnerCandidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientLearnerCandidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientLearnerCandidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecipientLearnerCandidateDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'admission_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.admissionNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecipientLearnerCandidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientLearnerCandidateDtoBuilder();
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
