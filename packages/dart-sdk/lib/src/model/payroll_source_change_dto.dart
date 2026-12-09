//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_member_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_source_change_dto.g.dart';

/// PayrollSourceChangeDto
///
/// Properties:
/// * [members]
@BuiltValue()
abstract class PayrollSourceChangeDto
    implements Built<PayrollSourceChangeDto, PayrollSourceChangeDtoBuilder> {
  @BuiltValueField(wireName: r'members')
  BuiltList<PayrollMemberDto> get members;

  PayrollSourceChangeDto._();

  factory PayrollSourceChangeDto([
    void updates(PayrollSourceChangeDtoBuilder b),
  ]) = _$PayrollSourceChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollSourceChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollSourceChangeDto> get serializer =>
      _$PayrollSourceChangeDtoSerializer();
}

class _$PayrollSourceChangeDtoSerializer
    implements PrimitiveSerializer<PayrollSourceChangeDto> {
  @override
  final Iterable<Type> types = const [
    PayrollSourceChangeDto,
    _$PayrollSourceChangeDto,
  ];

  @override
  final String wireName = r'PayrollSourceChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollSourceChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'members';
    yield serializers.serialize(
      object.members,
      specifiedType: const FullType(BuiltList, [FullType(PayrollMemberDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollSourceChangeDto object, {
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
    required PayrollSourceChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollMemberDto),
                    ]),
                  )
                  as BuiltList<PayrollMemberDto>;
          result.members.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollSourceChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollSourceChangeDtoBuilder();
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
