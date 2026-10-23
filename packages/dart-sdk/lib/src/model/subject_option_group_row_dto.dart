//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subject_option_group_row_dto.g.dart';

/// SubjectOptionGroupRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [name]
/// * [description]
/// * [minSelections]
/// * [maxSelections]
/// * [applicableLevels]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class SubjectOptionGroupRowDto
    implements
        Built<SubjectOptionGroupRowDto, SubjectOptionGroupRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'min_selections')
  num get minSelections;

  @BuiltValueField(wireName: r'max_selections')
  num get maxSelections;

  @BuiltValueField(wireName: r'applicable_levels')
  BuiltList<String> get applicableLevels;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  SubjectOptionGroupRowDto._();

  factory SubjectOptionGroupRowDto([
    void updates(SubjectOptionGroupRowDtoBuilder b),
  ]) = _$SubjectOptionGroupRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubjectOptionGroupRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubjectOptionGroupRowDto> get serializer =>
      _$SubjectOptionGroupRowDtoSerializer();
}

class _$SubjectOptionGroupRowDtoSerializer
    implements PrimitiveSerializer<SubjectOptionGroupRowDto> {
  @override
  final Iterable<Type> types = const [
    SubjectOptionGroupRowDto,
    _$SubjectOptionGroupRowDto,
  ];

  @override
  final String wireName = r'SubjectOptionGroupRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectOptionGroupRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'min_selections';
    yield serializers.serialize(
      object.minSelections,
      specifiedType: const FullType(num),
    );
    yield r'max_selections';
    yield serializers.serialize(
      object.maxSelections,
      specifiedType: const FullType(num),
    );
    yield r'applicable_levels';
    yield serializers.serialize(
      object.applicableLevels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubjectOptionGroupRowDto object, {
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
    required SubjectOptionGroupRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'min_selections':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.minSelections = valueDes;
          break;
        case r'max_selections':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxSelections = valueDes;
          break;
        case r'applicable_levels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.applicableLevels.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubjectOptionGroupRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubjectOptionGroupRowDtoBuilder();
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
