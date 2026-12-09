//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_waitlist_position_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_case_waitlist_view.g.dart';

/// TertiaryCaseWaitlistView
///
/// Properties:
/// * [caseId]
/// * [positions]
/// * [schoolTimezone]
/// * [serverNow]
@BuiltValue()
abstract class TertiaryCaseWaitlistView
    implements
        Built<TertiaryCaseWaitlistView, TertiaryCaseWaitlistViewBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'positions')
  BuiltList<TertiaryWaitlistPositionItemView> get positions;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  @BuiltValueField(wireName: r'server_now')
  DateTime get serverNow;

  TertiaryCaseWaitlistView._();

  factory TertiaryCaseWaitlistView([
    void updates(TertiaryCaseWaitlistViewBuilder b),
  ]) = _$TertiaryCaseWaitlistView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCaseWaitlistViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCaseWaitlistView> get serializer =>
      _$TertiaryCaseWaitlistViewSerializer();
}

class _$TertiaryCaseWaitlistViewSerializer
    implements PrimitiveSerializer<TertiaryCaseWaitlistView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCaseWaitlistView,
    _$TertiaryCaseWaitlistView,
  ];

  @override
  final String wireName = r'TertiaryCaseWaitlistView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCaseWaitlistView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'positions';
    yield serializers.serialize(
      object.positions,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryWaitlistPositionItemView),
      ]),
    );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
    yield r'server_now';
    yield serializers.serialize(
      object.serverNow,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCaseWaitlistView object, {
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
    required TertiaryCaseWaitlistViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'positions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryWaitlistPositionItemView),
                    ]),
                  )
                  as BuiltList<TertiaryWaitlistPositionItemView>;
          result.positions.replace(valueDes);
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        case r'server_now':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverNow = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCaseWaitlistView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCaseWaitlistViewBuilder();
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
