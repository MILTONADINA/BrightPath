//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_supersede_subject_dto.g.dart';

/// LocalePolicySupersedeSubjectDto
///
/// Properties:
/// * [intentId]
/// * [name] - Any script; never truncated
/// * [curriculumVersion] - The school's own curriculum version label
/// * [schemaVariantId] - Explicitly selected, admitted curriculum variant
/// * [effectiveFrom] - ISO date in the school calendar (BP-GLOBAL-AC-006)
/// * [baseVersionNo] - The version you reviewed (compare-and-set)
@BuiltValue()
abstract class LocalePolicySupersedeSubjectDto
    implements
        Built<
          LocalePolicySupersedeSubjectDto,
          LocalePolicySupersedeSubjectDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Any script; never truncated
  @BuiltValueField(wireName: r'name')
  String get name;

  /// The school's own curriculum version label
  @BuiltValueField(wireName: r'curriculum_version')
  String get curriculumVersion;

  /// Explicitly selected, admitted curriculum variant
  @BuiltValueField(wireName: r'schema_variant_id')
  String get schemaVariantId;

  /// ISO date in the school calendar (BP-GLOBAL-AC-006)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// The version you reviewed (compare-and-set)
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  LocalePolicySupersedeSubjectDto._();

  factory LocalePolicySupersedeSubjectDto([
    void updates(LocalePolicySupersedeSubjectDtoBuilder b),
  ]) = _$LocalePolicySupersedeSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySupersedeSubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySupersedeSubjectDto> get serializer =>
      _$LocalePolicySupersedeSubjectDtoSerializer();
}

class _$LocalePolicySupersedeSubjectDtoSerializer
    implements PrimitiveSerializer<LocalePolicySupersedeSubjectDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySupersedeSubjectDto,
    _$LocalePolicySupersedeSubjectDto,
  ];

  @override
  final String wireName = r'LocalePolicySupersedeSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySupersedeSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'curriculum_version';
    yield serializers.serialize(
      object.curriculumVersion,
      specifiedType: const FullType(String),
    );
    yield r'schema_variant_id';
    yield serializers.serialize(
      object.schemaVariantId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicySupersedeSubjectDto object, {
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
    required LocalePolicySupersedeSubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'curriculum_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.curriculumVersion = valueDes;
          break;
        case r'schema_variant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVariantId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicySupersedeSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySupersedeSubjectDtoBuilder();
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
