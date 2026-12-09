//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_move_school_dto.g.dart';

/// TenancyLifecycleMoveSchoolDto
///
/// Properties:
/// * [destinationParentId] - Destination group root organization id (same tenant)
/// * [expectedParentId] - The parent the caller observed (compare-and-set); a concurrent move makes this stale and is refused
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleMoveSchoolDto
    implements
        Built<
          TenancyLifecycleMoveSchoolDto,
          TenancyLifecycleMoveSchoolDtoBuilder
        > {
  /// Destination group root organization id (same tenant)
  @BuiltValueField(wireName: r'destination_parent_id')
  String get destinationParentId;

  /// The parent the caller observed (compare-and-set); a concurrent move makes this stale and is refused
  @BuiltValueField(wireName: r'expected_parent_id')
  String get expectedParentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleMoveSchoolDto._();

  factory TenancyLifecycleMoveSchoolDto([
    void updates(TenancyLifecycleMoveSchoolDtoBuilder b),
  ]) = _$TenancyLifecycleMoveSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleMoveSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleMoveSchoolDto> get serializer =>
      _$TenancyLifecycleMoveSchoolDtoSerializer();
}

class _$TenancyLifecycleMoveSchoolDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleMoveSchoolDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleMoveSchoolDto,
    _$TenancyLifecycleMoveSchoolDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleMoveSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleMoveSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'destination_parent_id';
    yield serializers.serialize(
      object.destinationParentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_parent_id';
    yield serializers.serialize(
      object.expectedParentId,
      specifiedType: const FullType(String),
    );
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
    TenancyLifecycleMoveSchoolDto object, {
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
    required TenancyLifecycleMoveSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'destination_parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationParentId = valueDes;
          break;
        case r'expected_parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedParentId = valueDes;
          break;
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
  TenancyLifecycleMoveSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleMoveSchoolDtoBuilder();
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
