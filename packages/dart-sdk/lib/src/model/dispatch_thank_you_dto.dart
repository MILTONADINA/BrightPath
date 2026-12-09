//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dispatch_thank_you_dto.g.dart';

/// DispatchThankYouDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
@BuiltValue()
abstract class DispatchThankYouDto
    implements Built<DispatchThankYouDto, DispatchThankYouDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  DispatchThankYouDto._();

  factory DispatchThankYouDto([void updates(DispatchThankYouDtoBuilder b)]) =
      _$DispatchThankYouDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DispatchThankYouDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DispatchThankYouDto> get serializer =>
      _$DispatchThankYouDtoSerializer();
}

class _$DispatchThankYouDtoSerializer
    implements PrimitiveSerializer<DispatchThankYouDto> {
  @override
  final Iterable<Type> types = const [
    DispatchThankYouDto,
    _$DispatchThankYouDto,
  ];

  @override
  final String wireName = r'DispatchThankYouDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DispatchThankYouDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DispatchThankYouDto object, {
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
    required DispatchThankYouDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DispatchThankYouDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DispatchThankYouDtoBuilder();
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
