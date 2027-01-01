//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guard_round_school_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guard_round_school_list.g.dart';

/// GuardRoundSchoolList
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class GuardRoundSchoolList
    implements Built<GuardRoundSchoolList, GuardRoundSchoolListBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GuardRoundSchoolView> get data;

  GuardRoundSchoolList._();

  factory GuardRoundSchoolList([void updates(GuardRoundSchoolListBuilder b)]) =
      _$GuardRoundSchoolList;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardRoundSchoolListBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardRoundSchoolList> get serializer =>
      _$GuardRoundSchoolListSerializer();
}

class _$GuardRoundSchoolListSerializer
    implements PrimitiveSerializer<GuardRoundSchoolList> {
  @override
  final Iterable<Type> types = const [
    GuardRoundSchoolList,
    _$GuardRoundSchoolList
  ];

  @override
  final String wireName = r'GuardRoundSchoolList';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardRoundSchoolList object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(GuardRoundSchoolView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardRoundSchoolList object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required GuardRoundSchoolListBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GuardRoundSchoolView)]),
          ) as BuiltList<GuardRoundSchoolView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardRoundSchoolList deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardRoundSchoolListBuilder();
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
