//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_rename_school_dto.g.dart';

/// TenancyLifecycleRenameSchoolDto
///
/// Properties:
/// * [displayName]
/// * [baseVersion] - Current display-name version (0 when none recorded yet)
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleRenameSchoolDto
    implements
        Built<
          TenancyLifecycleRenameSchoolDto,
          TenancyLifecycleRenameSchoolDtoBuilder
        > {
  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  /// Current display-name version (0 when none recorded yet)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleRenameSchoolDto._();

  factory TenancyLifecycleRenameSchoolDto([
    void updates(TenancyLifecycleRenameSchoolDtoBuilder b),
  ]) = _$TenancyLifecycleRenameSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleRenameSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleRenameSchoolDto> get serializer =>
      _$TenancyLifecycleRenameSchoolDtoSerializer();
}

class _$TenancyLifecycleRenameSchoolDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleRenameSchoolDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleRenameSchoolDto,
    _$TenancyLifecycleRenameSchoolDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleRenameSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleRenameSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
    TenancyLifecycleRenameSchoolDto object, {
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
    required TenancyLifecycleRenameSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
  TenancyLifecycleRenameSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleRenameSchoolDtoBuilder();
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
