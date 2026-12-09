//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_chapter_view_dto.g.dart';

/// AlumniOutcomesChapterViewDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [regionLevel]
/// * [regionCode]
/// * [international]
/// * [state] - PENDING_APPROVAL or APPROVED
/// * [implementation]
/// * [inferredMembers] - Members are never inferred
/// * [wireAuthority] - A chapter is never wire authority
@BuiltValue()
abstract class AlumniOutcomesChapterViewDto
    implements
        Built<
          AlumniOutcomesChapterViewDto,
          AlumniOutcomesChapterViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'region_level')
  String get regionLevel;

  @BuiltValueField(wireName: r'region_code')
  String get regionCode;

  @BuiltValueField(wireName: r'international')
  bool get international;

  /// PENDING_APPROVAL or APPROVED
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'implementation')
  AlumniOutcomesChapterViewDtoImplementationEnum get implementation;
  // enum implementationEnum {  NOT_ACTIVE,  APPROVED_NO_IMPLEMENTATION_CLAIM,  };

  /// Members are never inferred
  @BuiltValueField(wireName: r'inferred_members')
  AlumniOutcomesChapterViewDtoInferredMembersEnum get inferredMembers;
  // enum inferredMembersEnum {  0,  };

  /// A chapter is never wire authority
  @BuiltValueField(wireName: r'wire_authority')
  bool get wireAuthority;

  AlumniOutcomesChapterViewDto._();

  factory AlumniOutcomesChapterViewDto([
    void updates(AlumniOutcomesChapterViewDtoBuilder b),
  ]) = _$AlumniOutcomesChapterViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesChapterViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesChapterViewDto> get serializer =>
      _$AlumniOutcomesChapterViewDtoSerializer();
}

class _$AlumniOutcomesChapterViewDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesChapterViewDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesChapterViewDto,
    _$AlumniOutcomesChapterViewDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesChapterViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesChapterViewDto object, {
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
    yield r'region_level';
    yield serializers.serialize(
      object.regionLevel,
      specifiedType: const FullType(String),
    );
    yield r'region_code';
    yield serializers.serialize(
      object.regionCode,
      specifiedType: const FullType(String),
    );
    yield r'international';
    yield serializers.serialize(
      object.international,
      specifiedType: const FullType(bool),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'implementation';
    yield serializers.serialize(
      object.implementation,
      specifiedType: const FullType(
        AlumniOutcomesChapterViewDtoImplementationEnum,
      ),
    );
    yield r'inferred_members';
    yield serializers.serialize(
      object.inferredMembers,
      specifiedType: const FullType(
        AlumniOutcomesChapterViewDtoInferredMembersEnum,
      ),
    );
    yield r'wire_authority';
    yield serializers.serialize(
      object.wireAuthority,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesChapterViewDto object, {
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
    required AlumniOutcomesChapterViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'region_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regionLevel = valueDes;
          break;
        case r'region_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regionCode = valueDes;
          break;
        case r'international':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.international = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'implementation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesChapterViewDtoImplementationEnum,
                    ),
                  )
                  as AlumniOutcomesChapterViewDtoImplementationEnum;
          result.implementation = valueDes;
          break;
        case r'inferred_members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesChapterViewDtoInferredMembersEnum,
                    ),
                  )
                  as AlumniOutcomesChapterViewDtoInferredMembersEnum;
          result.inferredMembers = valueDes;
          break;
        case r'wire_authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.wireAuthority = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesChapterViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesChapterViewDtoBuilder();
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

class AlumniOutcomesChapterViewDtoImplementationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_ACTIVE')
  static const AlumniOutcomesChapterViewDtoImplementationEnum NOT_ACTIVE =
      _$alumniOutcomesChapterViewDtoImplementationEnum_NOT_ACTIVE;
  @BuiltValueEnumConst(wireName: r'APPROVED_NO_IMPLEMENTATION_CLAIM')
  static const AlumniOutcomesChapterViewDtoImplementationEnum
  APPROVED_NO_IMPLEMENTATION_CLAIM =
      _$alumniOutcomesChapterViewDtoImplementationEnum_APPROVED_NO_IMPLEMENTATION_CLAIM;

  static Serializer<AlumniOutcomesChapterViewDtoImplementationEnum>
  get serializer => _$alumniOutcomesChapterViewDtoImplementationEnumSerializer;

  const AlumniOutcomesChapterViewDtoImplementationEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesChapterViewDtoImplementationEnum> get values =>
      _$alumniOutcomesChapterViewDtoImplementationEnumValues;
  static AlumniOutcomesChapterViewDtoImplementationEnum valueOf(String name) =>
      _$alumniOutcomesChapterViewDtoImplementationEnumValueOf(name);
}

class AlumniOutcomesChapterViewDtoInferredMembersEnum extends EnumClass {
  /// Members are never inferred
  @BuiltValueEnumConst(wireName: r'0')
  static const AlumniOutcomesChapterViewDtoInferredMembersEnum n0 =
      _$alumniOutcomesChapterViewDtoInferredMembersEnum_n0;

  static Serializer<AlumniOutcomesChapterViewDtoInferredMembersEnum>
  get serializer => _$alumniOutcomesChapterViewDtoInferredMembersEnumSerializer;

  const AlumniOutcomesChapterViewDtoInferredMembersEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesChapterViewDtoInferredMembersEnum> get values =>
      _$alumniOutcomesChapterViewDtoInferredMembersEnumValues;
  static AlumniOutcomesChapterViewDtoInferredMembersEnum valueOf(String name) =>
      _$alumniOutcomesChapterViewDtoInferredMembersEnumValueOf(name);
}
