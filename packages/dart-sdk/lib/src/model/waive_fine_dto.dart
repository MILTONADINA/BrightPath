//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'waive_fine_dto.g.dart';

/// WaiveFineDto
///
/// Properties:
/// * [reason] - Reason for waiving the fine
@BuiltValue()
abstract class WaiveFineDto
    implements Built<WaiveFineDto, WaiveFineDtoBuilder> {
  /// Reason for waiving the fine
  @BuiltValueField(wireName: r'reason')
  String get reason;

  WaiveFineDto._();

  factory WaiveFineDto([void updates(WaiveFineDtoBuilder b)]) = _$WaiveFineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WaiveFineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WaiveFineDto> get serializer => _$WaiveFineDtoSerializer();
}

class _$WaiveFineDtoSerializer implements PrimitiveSerializer<WaiveFineDto> {
  @override
  final Iterable<Type> types = const [WaiveFineDto, _$WaiveFineDto];

  @override
  final String wireName = r'WaiveFineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WaiveFineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WaiveFineDto object, {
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
    required WaiveFineDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WaiveFineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WaiveFineDtoBuilder();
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
