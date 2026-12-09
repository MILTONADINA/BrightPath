//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_component_dto.g.dart';

/// CreateExamComponentDto
///
/// Properties:
/// * [examPeriodId] - Exam period
/// * [courseOfferingId] - Course offering
/// * [componentKey] - Stable component key within the course and period
/// * [name] - Component name
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class CreateExamComponentDto
    implements Built<CreateExamComponentDto, CreateExamComponentDtoBuilder> {
  /// Exam period
  @BuiltValueField(wireName: r'exam_period_id')
  String get examPeriodId;

  /// Course offering
  @BuiltValueField(wireName: r'course_offering_id')
  String get courseOfferingId;

  /// Stable component key within the course and period
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  /// Component name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateExamComponentDto._();

  factory CreateExamComponentDto([
    void updates(CreateExamComponentDtoBuilder b),
  ]) = _$CreateExamComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamComponentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamComponentDto> get serializer =>
      _$CreateExamComponentDtoSerializer();
}

class _$CreateExamComponentDtoSerializer
    implements PrimitiveSerializer<CreateExamComponentDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamComponentDto,
    _$CreateExamComponentDto,
  ];

  @override
  final String wireName = r'CreateExamComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamComponentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_period_id';
    yield serializers.serialize(
      object.examPeriodId,
      specifiedType: const FullType(String),
    );
    yield r'course_offering_id';
    yield serializers.serialize(
      object.courseOfferingId,
      specifiedType: const FullType(String),
    );
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamComponentDto object, {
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
    required CreateExamComponentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examPeriodId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseOfferingId = valueDes;
          break;
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamComponentDtoBuilder();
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
