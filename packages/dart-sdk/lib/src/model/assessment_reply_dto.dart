//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_reply_dto.g.dart';

/// AssessmentReplyDto
///
/// Properties:
/// * [id]
/// * [assessmentVersion]
/// * [kind]
/// * [body]
/// * [createdAt]
@BuiltValue()
abstract class AssessmentReplyDto
    implements Built<AssessmentReplyDto, AssessmentReplyDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assessment_version')
  num get assessmentVersion;

  @BuiltValueField(wireName: r'kind')
  AssessmentReplyDtoKindEnum get kind;
  // enum kindEnum {  RESPONSE,  ACCOMMODATION,  APPEAL,  };

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssessmentReplyDto._();

  factory AssessmentReplyDto([void updates(AssessmentReplyDtoBuilder b)]) =
      _$AssessmentReplyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentReplyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentReplyDto> get serializer =>
      _$AssessmentReplyDtoSerializer();
}

class _$AssessmentReplyDtoSerializer
    implements PrimitiveSerializer<AssessmentReplyDto> {
  @override
  final Iterable<Type> types = const [AssessmentReplyDto, _$AssessmentReplyDto];

  @override
  final String wireName = r'AssessmentReplyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentReplyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assessment_version';
    yield serializers.serialize(
      object.assessmentVersion,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AssessmentReplyDtoKindEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentReplyDto object, {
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
    required AssessmentReplyDtoBuilder result,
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
        case r'assessment_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.assessmentVersion = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentReplyDtoKindEnum),
          ) as AssessmentReplyDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentReplyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentReplyDtoBuilder();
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

class AssessmentReplyDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESPONSE')
  static const AssessmentReplyDtoKindEnum RESPONSE =
      _$assessmentReplyDtoKindEnum_RESPONSE;
  @BuiltValueEnumConst(wireName: r'ACCOMMODATION')
  static const AssessmentReplyDtoKindEnum ACCOMMODATION =
      _$assessmentReplyDtoKindEnum_ACCOMMODATION;
  @BuiltValueEnumConst(wireName: r'APPEAL')
  static const AssessmentReplyDtoKindEnum APPEAL =
      _$assessmentReplyDtoKindEnum_APPEAL;

  static Serializer<AssessmentReplyDtoKindEnum> get serializer =>
      _$assessmentReplyDtoKindEnumSerializer;

  const AssessmentReplyDtoKindEnum._(String name) : super(name);

  static BuiltSet<AssessmentReplyDtoKindEnum> get values =>
      _$assessmentReplyDtoKindEnumValues;
  static AssessmentReplyDtoKindEnum valueOf(String name) =>
      _$assessmentReplyDtoKindEnumValueOf(name);
}
