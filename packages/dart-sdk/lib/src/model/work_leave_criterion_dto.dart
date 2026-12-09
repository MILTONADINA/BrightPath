//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_criterion_dto.g.dart';

/// WorkLeaveCriterionDto
///
/// Properties:
/// * [code]
/// * [description] - Published job-related description
@BuiltValue()
abstract class WorkLeaveCriterionDto
    implements Built<WorkLeaveCriterionDto, WorkLeaveCriterionDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Published job-related description
  @BuiltValueField(wireName: r'description')
  String get description;

  WorkLeaveCriterionDto._();

  factory WorkLeaveCriterionDto([
    void updates(WorkLeaveCriterionDtoBuilder b),
  ]) = _$WorkLeaveCriterionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveCriterionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveCriterionDto> get serializer =>
      _$WorkLeaveCriterionDtoSerializer();
}

class _$WorkLeaveCriterionDtoSerializer
    implements PrimitiveSerializer<WorkLeaveCriterionDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveCriterionDto,
    _$WorkLeaveCriterionDto,
  ];

  @override
  final String wireName = r'WorkLeaveCriterionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveCriterionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveCriterionDto object, {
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
    required WorkLeaveCriterionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveCriterionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveCriterionDtoBuilder();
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
