//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_programme_item_dto.g.dart';

/// AcademicProgrammeItemDto
///
/// Properties:
/// * [code]
/// * [name]
/// * [programType]
/// * [durationYears]
/// * [totalCredits]
/// * [description]
/// * [requirements]
/// * [id]
/// * [isOffered]
/// * [versionNo]
/// * [effectiveFrom]
@BuiltValue()
abstract class AcademicProgrammeItemDto
    implements
        Built<AcademicProgrammeItemDto, AcademicProgrammeItemDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'program_type')
  String get programType;

  @BuiltValueField(wireName: r'duration_years')
  String get durationYears;

  @BuiltValueField(wireName: r'total_credits')
  num get totalCredits;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'requirements')
  String? get requirements;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'is_offered')
  bool? get isOffered;

  @BuiltValueField(wireName: r'version_no')
  num? get versionNo;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  AcademicProgrammeItemDto._();

  factory AcademicProgrammeItemDto(
          [void updates(AcademicProgrammeItemDtoBuilder b)]) =
      _$AcademicProgrammeItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicProgrammeItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicProgrammeItemDto> get serializer =>
      _$AcademicProgrammeItemDtoSerializer();
}

class _$AcademicProgrammeItemDtoSerializer
    implements PrimitiveSerializer<AcademicProgrammeItemDto> {
  @override
  final Iterable<Type> types = const [
    AcademicProgrammeItemDto,
    _$AcademicProgrammeItemDto
  ];

  @override
  final String wireName = r'AcademicProgrammeItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicProgrammeItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'program_type';
    yield serializers.serialize(
      object.programType,
      specifiedType: const FullType(String),
    );
    yield r'duration_years';
    yield serializers.serialize(
      object.durationYears,
      specifiedType: const FullType(String),
    );
    yield r'total_credits';
    yield serializers.serialize(
      object.totalCredits,
      specifiedType: const FullType(num),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'requirements';
    yield object.requirements == null
        ? null
        : serializers.serialize(
            object.requirements,
            specifiedType: const FullType.nullable(String),
          );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'is_offered';
    yield object.isOffered == null
        ? null
        : serializers.serialize(
            object.isOffered,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'version_no';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicProgrammeItemDto object, {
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
    required AcademicProgrammeItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'program_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programType = valueDes;
          break;
        case r'duration_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.durationYears = valueDes;
          break;
        case r'total_credits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalCredits = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'requirements':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.requirements = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'is_offered':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.isOffered = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicProgrammeItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicProgrammeItemDtoBuilder();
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
