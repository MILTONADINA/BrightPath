//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_archive_school_dto.g.dart';

/// TenancyLifecycleArchiveSchoolDto
///
/// Properties:
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleArchiveSchoolDto
    implements
        Built<
          TenancyLifecycleArchiveSchoolDto,
          TenancyLifecycleArchiveSchoolDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleArchiveSchoolDto._();

  factory TenancyLifecycleArchiveSchoolDto([
    void updates(TenancyLifecycleArchiveSchoolDtoBuilder b),
  ]) = _$TenancyLifecycleArchiveSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleArchiveSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleArchiveSchoolDto> get serializer =>
      _$TenancyLifecycleArchiveSchoolDtoSerializer();
}

class _$TenancyLifecycleArchiveSchoolDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleArchiveSchoolDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleArchiveSchoolDto,
    _$TenancyLifecycleArchiveSchoolDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleArchiveSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleArchiveSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    TenancyLifecycleArchiveSchoolDto object, {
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
    required TenancyLifecycleArchiveSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  TenancyLifecycleArchiveSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleArchiveSchoolDtoBuilder();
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
