//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_source_change_diff_dto.g.dart';

/// StaffPayrollSourceChangeDiffDto
///
/// Properties:
/// * [changed]
/// * [added]
/// * [removed]
/// * [modified]
@BuiltValue()
abstract class StaffPayrollSourceChangeDiffDto
    implements
        Built<
          StaffPayrollSourceChangeDiffDto,
          StaffPayrollSourceChangeDiffDtoBuilder
        > {
  @BuiltValueField(wireName: r'changed')
  bool get changed;

  @BuiltValueField(wireName: r'added')
  BuiltList<String> get added;

  @BuiltValueField(wireName: r'removed')
  BuiltList<String> get removed;

  @BuiltValueField(wireName: r'modified')
  BuiltList<String> get modified;

  StaffPayrollSourceChangeDiffDto._();

  factory StaffPayrollSourceChangeDiffDto([
    void updates(StaffPayrollSourceChangeDiffDtoBuilder b),
  ]) = _$StaffPayrollSourceChangeDiffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollSourceChangeDiffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollSourceChangeDiffDto> get serializer =>
      _$StaffPayrollSourceChangeDiffDtoSerializer();
}

class _$StaffPayrollSourceChangeDiffDtoSerializer
    implements PrimitiveSerializer<StaffPayrollSourceChangeDiffDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollSourceChangeDiffDto,
    _$StaffPayrollSourceChangeDiffDto,
  ];

  @override
  final String wireName = r'StaffPayrollSourceChangeDiffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollSourceChangeDiffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'changed';
    yield serializers.serialize(
      object.changed,
      specifiedType: const FullType(bool),
    );
    yield r'added';
    yield serializers.serialize(
      object.added,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'removed';
    yield serializers.serialize(
      object.removed,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'modified';
    yield serializers.serialize(
      object.modified,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollSourceChangeDiffDto object, {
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
    required StaffPayrollSourceChangeDiffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'changed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.changed = valueDes;
          break;
        case r'added':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.added.replace(valueDes);
          break;
        case r'removed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.removed.replace(valueDes);
          break;
        case r'modified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.modified.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollSourceChangeDiffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollSourceChangeDiffDtoBuilder();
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
