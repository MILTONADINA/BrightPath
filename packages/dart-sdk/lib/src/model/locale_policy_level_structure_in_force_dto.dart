//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/locale_policy_level_structure_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_level_structure_in_force_dto.g.dart';

/// LocalePolicyLevelStructureInForceDto
///
/// Properties:
/// * [onDate] - The school-calendar date the version was decided on
/// * [version] - Null when no version is in force on that date
@BuiltValue()
abstract class LocalePolicyLevelStructureInForceDto
    implements
        Built<
          LocalePolicyLevelStructureInForceDto,
          LocalePolicyLevelStructureInForceDtoBuilder
        > {
  /// The school-calendar date the version was decided on
  @BuiltValueField(wireName: r'on_date')
  String get onDate;

  /// Null when no version is in force on that date
  @BuiltValueField(wireName: r'version')
  LocalePolicyLevelStructureDto? get version;

  LocalePolicyLevelStructureInForceDto._();

  factory LocalePolicyLevelStructureInForceDto([
    void updates(LocalePolicyLevelStructureInForceDtoBuilder b),
  ]) = _$LocalePolicyLevelStructureInForceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLevelStructureInForceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLevelStructureInForceDto> get serializer =>
      _$LocalePolicyLevelStructureInForceDtoSerializer();
}

class _$LocalePolicyLevelStructureInForceDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLevelStructureInForceDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLevelStructureInForceDto,
    _$LocalePolicyLevelStructureInForceDto,
  ];

  @override
  final String wireName = r'LocalePolicyLevelStructureInForceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLevelStructureInForceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'on_date';
    yield serializers.serialize(
      object.onDate,
      specifiedType: const FullType(String),
    );
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType.nullable(LocalePolicyLevelStructureDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLevelStructureInForceDto object, {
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
    required LocalePolicyLevelStructureInForceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'on_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.onDate = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LocalePolicyLevelStructureDto,
                    ),
                  )
                  as LocalePolicyLevelStructureDto?;
          if (valueDes == null) continue;
          result.version.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyLevelStructureInForceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLevelStructureInForceDtoBuilder();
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
