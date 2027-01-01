//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'handover_learner_dto.g.dart';

/// HandoverLearnerDto
///
/// Properties:
/// * [id]
/// * [fullName]
/// * [admissionNumber]
@BuiltValue()
abstract class HandoverLearnerDto
    implements Built<HandoverLearnerDto, HandoverLearnerDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  HandoverLearnerDto._();

  factory HandoverLearnerDto([void updates(HandoverLearnerDtoBuilder b)]) =
      _$HandoverLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HandoverLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HandoverLearnerDto> get serializer =>
      _$HandoverLearnerDtoSerializer();
}

class _$HandoverLearnerDtoSerializer
    implements PrimitiveSerializer<HandoverLearnerDto> {
  @override
  final Iterable<Type> types = const [HandoverLearnerDto, _$HandoverLearnerDto];

  @override
  final String wireName = r'HandoverLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HandoverLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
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
    HandoverLearnerDto object, {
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
    required HandoverLearnerDtoBuilder result,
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
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fullName = valueDes;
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
  HandoverLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HandoverLearnerDtoBuilder();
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
