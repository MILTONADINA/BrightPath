//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_allocation_dto.g.dart';

/// EndAllocationDto
///
/// Properties:
/// * [endDate] - End date of allocation
@BuiltValue()
abstract class EndAllocationDto
    implements Built<EndAllocationDto, EndAllocationDtoBuilder> {
  /// End date of allocation
  @BuiltValueField(wireName: r'endDate')
  String get endDate;

  EndAllocationDto._();

  factory EndAllocationDto([void updates(EndAllocationDtoBuilder b)]) =
      _$EndAllocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndAllocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndAllocationDto> get serializer =>
      _$EndAllocationDtoSerializer();
}

class _$EndAllocationDtoSerializer
    implements PrimitiveSerializer<EndAllocationDto> {
  @override
  final Iterable<Type> types = const [EndAllocationDto, _$EndAllocationDto];

  @override
  final String wireName = r'EndAllocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndAllocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'endDate';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EndAllocationDto object, {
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
    required EndAllocationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'endDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EndAllocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndAllocationDtoBuilder();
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
