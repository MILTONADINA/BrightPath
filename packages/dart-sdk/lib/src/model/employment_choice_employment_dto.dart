//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_choice_exit_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_choice_employment_dto.g.dart';

/// EmploymentChoiceEmploymentDto
///
/// Properties:
/// * [id]
/// * [currentVersion]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [exit]
@BuiltValue()
abstract class EmploymentChoiceEmploymentDto
    implements
        Built<EmploymentChoiceEmploymentDto,
            EmploymentChoiceEmploymentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'exit')
  EmploymentChoiceExitDto? get exit;

  EmploymentChoiceEmploymentDto._();

  factory EmploymentChoiceEmploymentDto(
          [void updates(EmploymentChoiceEmploymentDtoBuilder b)]) =
      _$EmploymentChoiceEmploymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentChoiceEmploymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentChoiceEmploymentDto> get serializer =>
      _$EmploymentChoiceEmploymentDtoSerializer();
}

class _$EmploymentChoiceEmploymentDtoSerializer
    implements PrimitiveSerializer<EmploymentChoiceEmploymentDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentChoiceEmploymentDto,
    _$EmploymentChoiceEmploymentDto
  ];

  @override
  final String wireName = r'EmploymentChoiceEmploymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentChoiceEmploymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'exit';
    yield object.exit == null
        ? null
        : serializers.serialize(
            object.exit,
            specifiedType: const FullType.nullable(EmploymentChoiceExitDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentChoiceEmploymentDto object, {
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
    required EmploymentChoiceEmploymentDtoBuilder result,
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
        case r'current_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.currentVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'exit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(EmploymentChoiceExitDto),
          ) as EmploymentChoiceExitDto?;
          if (valueDes == null) continue;
          result.exit.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentChoiceEmploymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentChoiceEmploymentDtoBuilder();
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
