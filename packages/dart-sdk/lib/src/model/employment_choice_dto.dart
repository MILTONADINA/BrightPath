//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_choice_employment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_choice_dto.g.dart';

/// EmploymentChoiceDto
///
/// Properties:
/// * [staffId]
/// * [organizationId]
/// * [schoolName]
/// * [displayName]
/// * [employment]
@BuiltValue()
abstract class EmploymentChoiceDto
    implements Built<EmploymentChoiceDto, EmploymentChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'school_name')
  String get schoolName;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'employment')
  EmploymentChoiceEmploymentDto? get employment;

  EmploymentChoiceDto._();

  factory EmploymentChoiceDto([void updates(EmploymentChoiceDtoBuilder b)]) =
      _$EmploymentChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentChoiceDto> get serializer =>
      _$EmploymentChoiceDtoSerializer();
}

class _$EmploymentChoiceDtoSerializer
    implements PrimitiveSerializer<EmploymentChoiceDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentChoiceDto,
    _$EmploymentChoiceDto
  ];

  @override
  final String wireName = r'EmploymentChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'school_name';
    yield serializers.serialize(
      object.schoolName,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'employment';
    yield object.employment == null
        ? null
        : serializers.serialize(
            object.employment,
            specifiedType:
                const FullType.nullable(EmploymentChoiceEmploymentDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentChoiceDto object, {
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
    required EmploymentChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'school_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolName = valueDes;
          break;
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.displayName = valueDes;
          break;
        case r'employment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(EmploymentChoiceEmploymentDto),
          ) as EmploymentChoiceEmploymentDto?;
          if (valueDes == null) continue;
          result.employment.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentChoiceDtoBuilder();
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
