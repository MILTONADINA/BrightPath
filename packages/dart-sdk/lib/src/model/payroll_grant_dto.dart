//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_grant_dto.g.dart';

/// PayrollGrantDto
///
/// Properties:
/// * [principalId]
/// * [capabilities]
@BuiltValue()
abstract class PayrollGrantDto
    implements Built<PayrollGrantDto, PayrollGrantDtoBuilder> {
  @BuiltValueField(wireName: r'principalId')
  String get principalId;

  @BuiltValueField(wireName: r'capabilities')
  BuiltList<String> get capabilities;

  PayrollGrantDto._();

  factory PayrollGrantDto([void updates(PayrollGrantDtoBuilder b)]) =
      _$PayrollGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollGrantDto> get serializer =>
      _$PayrollGrantDtoSerializer();
}

class _$PayrollGrantDtoSerializer
    implements PrimitiveSerializer<PayrollGrantDto> {
  @override
  final Iterable<Type> types = const [PayrollGrantDto, _$PayrollGrantDto];

  @override
  final String wireName = r'PayrollGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principalId';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollGrantDto object, {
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
    required PayrollGrantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'principalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.capabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollGrantDtoBuilder();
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
