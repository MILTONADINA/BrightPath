//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/round_officer_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_officer_list.g.dart';

/// RoundOfficerList
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class RoundOfficerList
    implements Built<RoundOfficerList, RoundOfficerListBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RoundOfficerView> get data;

  RoundOfficerList._();

  factory RoundOfficerList([void updates(RoundOfficerListBuilder b)]) =
      _$RoundOfficerList;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundOfficerListBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundOfficerList> get serializer =>
      _$RoundOfficerListSerializer();
}

class _$RoundOfficerListSerializer
    implements PrimitiveSerializer<RoundOfficerList> {
  @override
  final Iterable<Type> types = const [RoundOfficerList, _$RoundOfficerList];

  @override
  final String wireName = r'RoundOfficerList';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundOfficerList object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RoundOfficerView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundOfficerList object, {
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
    required RoundOfficerListBuilder result,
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
                const FullType(BuiltList, [FullType(RoundOfficerView)]),
          ) as BuiltList<RoundOfficerView>;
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
  RoundOfficerList deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundOfficerListBuilder();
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
